import './setup';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../db/db';
import {
  clearAllData,
  clearHabitLogForDate,
  cycleBinaryHabitLog,
  getLogForHabitAndDate,
  saveHabit,
  upsertHabitLog
} from '../db/queries';
import {
  binaryDisplayState,
  formatCellNumber,
  getContrastingTextColor,
  getNumericCellBackground,
  getNumericColorScale,
  getNumericEditorInitialValue,
  nextBinaryCycleAction,
  parseHabitConfig,
  resolveHabitCellValue
} from '../utils/habitDisplay';
import type { HabitLog } from '../types';

const makeLog = (value: number): HabitLog => ({
  id: 'log-1',
  habit_id: 'habit-1',
  date: '2026-12-06',
  value,
  updated_at: 0,
  deleted: 0,
  synced: 0
});

describe('tracker cell display rules', () => {
  it('shows recorded values first, including a recorded zero', () => {
    expect(resolveHabitCellValue(makeLog(0), 5)).toEqual({ value: 0, isDefault: false });
    expect(resolveHabitCellValue(makeLog(3), 5)).toEqual({ value: 3, isDefault: false });
  });

  it('renders a statistical default as if recorded when no log exists', () => {
    expect(resolveHabitCellValue(undefined, 0)).toEqual({ value: 0, isDefault: true });
    expect(resolveHabitCellValue(undefined, 1)).toEqual({ value: 1, isDefault: true });
    expect(resolveHabitCellValue(undefined, null)).toEqual({ value: null, isDefault: false });
  });

  it('distinguishes missing, not done, and done binary states', () => {
    expect(binaryDisplayState(null)).toBe('missing');
    expect(binaryDisplayState(0)).toBe('not_done');
    expect(binaryDisplayState(1)).toBe('done');
  });

  it('cycles missing -> done -> not done -> missing', () => {
    expect(nextBinaryCycleAction(undefined)).toEqual({ type: 'upsert', value: 1 });
    expect(nextBinaryCycleAction(1)).toEqual({ type: 'upsert', value: 0 });
    expect(nextBinaryCycleAction(0)).toEqual({ type: 'clear' });
  });

  it('pre-fills the numeric editor from the log or picker default', () => {
    expect(getNumericEditorInitialValue(undefined, {})).toBe('');
    expect(getNumericEditorInitialValue(undefined, { default_picker_value: 0 })).toBe('0');
    expect(getNumericEditorInitialValue(undefined, { default_picker_value: 2.5 })).toBe('2.5');
    expect(getNumericEditorInitialValue(makeLog(0), { default_picker_value: 2.5 })).toBe('0');
  });

  it('formats compact numbers without float noise', () => {
    expect(formatCellNumber(0)).toBe('0');
    expect(formatCellNumber(1.234567)).toBe('1.2346');
    expect(formatCellNumber(12.5)).toBe('12.5');
  });

  it('uses a valid min/max pair only for background scaling', () => {
    const habit = {
      id: 'h',
      name: 'Cycling',
      data_type: 'float' as const,
      unit: 'km',
      is_good: true,
      default_value: null,
      widget_type: 'counter' as const,
      config_json: JSON.stringify({ min: 0, max: 10, color: '#ff0000' }),
      updated_at: 0,
      deleted: 0,
      synced: 0
    };

    const scale = getNumericColorScale(habit);
    expect(scale).toEqual({ min: 0, max: 10, color: '#ff0000' });
    expect(getNumericCellBackground(null, scale)).toBeUndefined();
    // At or below the minimum the cell stays transparent.
    expect(getNumericCellBackground(0, scale)).toBeUndefined();
    expect(getNumericCellBackground(-5, scale)).toBeUndefined();
    expect(getNumericCellBackground(5, scale)).toBe('rgba(255, 0, 0, 0.325)');
    expect(getNumericCellBackground(10, scale)).toBe('rgba(255, 0, 0, 0.650)');
    // Values outside the range are tinted at the nearest end, not clamped.
    expect(getNumericCellBackground(20, scale)).toBe('rgba(255, 0, 0, 0.650)');

    expect(getContrastingTextColor('#ffffff')).toBe('#000000');
    expect(getContrastingTextColor('#000000')).toBe('#ffffff');
    expect(getContrastingTextColor('not-a-color')).toBe('#000000');

    expect(
      getNumericColorScale({ ...habit, config_json: JSON.stringify({ min: 10, max: 10 }) })
    ).toBeNull();
    expect(
      getNumericColorScale({ ...habit, config_json: JSON.stringify({ min: 0 }) })
    ).toBeNull();
  });

  it('parses habit config defensively', () => {
    expect(parseHabitConfig(undefined)).toEqual({});
    expect(parseHabitConfig('not json')).toEqual({});
    expect(parseHabitConfig('[]')).toEqual({});
    expect(parseHabitConfig('{"min":0,"max":5}')).toEqual({ min: 0, max: 5 });
  });
});

describe('tracker logging through IndexedDB', () => {
  beforeEach(async () => {
    await clearAllData();
  });

  const createBinaryHabit = () =>
    saveHabit({
      name: 'Meditation',
      data_type: 'binary',
      unit: null,
      is_good: true,
      default_value: null,
      widget_type: 'toggle',
      config_json: '{}'
    });

  it('cycles binary logging and soft-deletes when returning to missing', async () => {
    const habit = await createBinaryHabit();
    const date = '2026-12-06';

    await cycleBinaryHabitLog(habit.id, date);
    let log = await getLogForHabitAndDate(habit.id, date);
    expect(log?.value).toBe(1);
    expect(log?.synced).toBe(0);

    await cycleBinaryHabitLog(habit.id, date);
    log = await getLogForHabitAndDate(habit.id, date);
    expect(log?.value).toBe(0);

    // A recorded zero is a real value, not a missing entry.
    const rawZero = await db.habit_logs
      .where('[habit_id+date]')
      .equals([habit.id, date])
      .first();
    expect(rawZero?.deleted).toBe(0);

    await cycleBinaryHabitLog(habit.id, date);
    expect(await getLogForHabitAndDate(habit.id, date)).toBeUndefined();

    const rawDeleted = await db.habit_logs
      .where('[habit_id+date]')
      .equals([habit.id, date])
      .first();
    expect(rawDeleted?.deleted).toBe(1);
    expect(rawDeleted?.synced).toBe(0);
  });

  it('upserts and clears numeric logs (shared popup actions)', async () => {
    const habit = await saveHabit({
      name: 'Cycling',
      data_type: 'float',
      unit: 'km',
      is_good: true,
      default_value: null,
      widget_type: 'counter',
      config_json: '{}'
    });
    const date = '2026-12-06';

    await upsertHabitLog(habit.id, date, 0);
    let log = await getLogForHabitAndDate(habit.id, date);
    expect(log?.value).toBe(0);

    await upsertHabitLog(habit.id, date, 12.5);
    log = await getLogForHabitAndDate(habit.id, date);
    expect(log?.value).toBe(12.5);

    await clearHabitLogForDate(habit.id, date);
    expect(await getLogForHabitAndDate(habit.id, date)).toBeUndefined();

    // Clear soft-deletes instead of removing the row so the action can sync.
    const rows = await db.habit_logs.where('habit_id').equals(habit.id).toArray();
    expect(rows).toHaveLength(1);
    expect(rows[0].deleted).toBe(1);
    expect(rows[0].synced).toBe(0);
  });

  it('persists optional min/max in config_json without a schema change', async () => {
    const habit = await saveHabit({
      name: 'Cycling',
      data_type: 'float',
      unit: 'km',
      is_good: true,
      default_value: null,
      widget_type: 'counter',
      config_json: JSON.stringify({ min: 0, max: 10 })
    });

    const stored = await db.habits.get(habit.id);
    const config = parseHabitConfig(stored?.config_json);
    expect(config.min).toBe(0);
    expect(config.max).toBe(10);
  });
});
