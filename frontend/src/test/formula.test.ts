import { describe, it, expect } from 'vitest';
import {
  analyzeFormula,
  detectMetricCycle,
  evaluateDerivedMetricForDate,
  evaluateFormulaAst,
  extractReferences,
  parseFormula,
  referenceKey
} from '../formula';
import type {
  FormulaEvalHabit,
  FormulaEvalMetric,
  FormulaEvaluationSource,
  FormulaHabitInfo,
  FormulaMetricInfo
} from '../formula';

function evaluate(formula: string, references: Record<string, number | null> = {}) {
  const parsed = parseFormula(formula);
  expect(parsed.errors).toEqual([]);
  expect(parsed.ast).not.toBeNull();
  if (!parsed.ast) throw new Error('Expected a parsed AST');

  return evaluateFormulaAst(parsed.ast, (reference) => references[referenceKey(reference)] ?? null);
}

interface SourceInput {
  habits?: FormulaEvalHabit[];
  metrics?: FormulaEvalMetric[];
  logs?: Record<string, number>;
}

function makeSource(input: SourceInput = {}): FormulaEvaluationSource {
  return {
    habits: new Map((input.habits ?? []).map((habit) => [habit.id, habit])),
    metrics: new Map((input.metrics ?? []).map((metric) => [metric.id, metric])),
    getLogValue: (habitId, date) => input.logs?.[`${habitId}:${date}`] ?? null
  };
}

function habit(
  id: string,
  data_type: 'binary' | 'float' = 'float',
  deleted = 0,
  name = id
): FormulaHabitInfo {
  return { id, name, emoji: null, data_type, deleted };
}

function metric(
  id: string,
  formula: string,
  deleted = 0,
  name = id
): FormulaMetricInfo {
  return { id, name, emoji: null, formula, config_json: '{}', deleted };
}

describe('Formula parsing and precedence', () => {
  it('honours arithmetic precedence and left associativity', () => {
    expect(evaluate('2 + 3 * 4')).toBe(14);
    expect(evaluate('(2 + 3) * 4')).toBe(20);
    expect(evaluate('10 - 2 - 3')).toBe(5);
    expect(evaluate('8 / 4 / 2')).toBe(1);
    expect(evaluate('-2 + 3')).toBe(1);
    expect(evaluate('--2')).toBe(2);
    expect(evaluate('.5 + 1.5')).toBe(2);
  });

  it('parses comparisons and logical operators with lower precedence', () => {
    expect(evaluate('1 < 2 && 3 >= 3')).toBe(1);
    expect(evaluate('1 < 2 || 5 < 4')).toBe(1);
    expect(evaluate('(1 + 2) > 2')).toBe(1);
    expect(evaluate('1 > 2 == (3 > 4)')).toBe(1);
  });

  it('reports syntax errors instead of producing an AST', () => {
    for (const formula of ['', '1 +', '(1 + 2', '1 + 2)', '1 & 2', '{nope:1}', '2 3']) {
      const parsed = parseFormula(formula);
      expect(parsed.ast).toBeNull();
      expect(parsed.errors.length).toBeGreaterThan(0);
    }
  });

  it('rejects non-finite literals and treats non-finite evaluation values as missing', () => {
    const oversizedLiteral = parseFormula('9'.repeat(400));
    expect(oversizedLiteral.ast).toBeNull();
    expect(oversizedLiteral.errors[0]?.message).toBe('Numeric literal must be finite.');

    expect(
      evaluate('{habit:a} * {habit:b}', {
        'habit:a': Number.MAX_VALUE,
        'habit:b': Number.MAX_VALUE
      })
    ).toBeNull();
    expect(evaluate('{habit:a}', { 'habit:a': Number.POSITIVE_INFINITY })).toBeNull();
  });

  it('extracts unique stable references in source order', () => {
    const parsed = parseFormula('{habit:a} + {metric:b} * {habit:a}');
    expect(parsed.ast).not.toBeNull();
    if (!parsed.ast) throw new Error('Expected a parsed AST');

    expect(extractReferences(parsed.ast)).toEqual([
      { kind: 'habit', id: 'a' },
      { kind: 'metric', id: 'b' }
    ]);
  });
});

describe('Formula type inference and validation', () => {
  const habits = [habit('num', 'float'), habit('bin', 'binary')];

  it('infers numeric and binary result types', () => {
    const environment = { habits, metrics: [] };

    expect(analyzeFormula('{habit:num} + 1', environment).type).toBe('numeric');
    expect(analyzeFormula('{habit:num} > 2', environment).type).toBe('binary');
    expect(analyzeFormula('{habit:bin} && {habit:bin}', environment).type).toBe('binary');
    expect(analyzeFormula('({habit:num} + 1) > 2', environment).isValid).toBe(true);
    expect(
      analyzeFormula('({habit:num} > 1) == ({habit:num} > 2)', environment).type
    ).toBe('binary');
  });

  it('allows binary values in arithmetic and infers numeric results', () => {
    const environment = { habits, metrics: [] };
    const binaryExpression = '({habit:bin} && {habit:bin})';

    expect(analyzeFormula(`${binaryExpression} + 1`, environment)).toMatchObject({
      isValid: true,
      type: 'numeric'
    });
    expect(analyzeFormula(`-${binaryExpression}`, environment)).toMatchObject({
      isValid: true,
      type: 'numeric'
    });
    expect(
      analyzeFormula('{habit:bin} + {habit:bin} + {habit:bin} + {habit:num}', environment)
    ).toMatchObject({ isValid: true, type: 'numeric' });
  });

  it('rejects numeric values where binary operands are required', () => {
    const environment = { habits, metrics: [] };

    expect(analyzeFormula('{habit:num} && {habit:bin}', environment).isValid).toBe(false);
    expect(analyzeFormula('{habit:num} > 1 && 1', environment).isValid).toBe(false);
  });

  it('rejects mixing numeric and binary comparisons', () => {
    const environment = { habits, metrics: [] };
    expect(analyzeFormula('{habit:num} > {habit:bin}', environment).isValid).toBe(false);
  });

  it('blocks unknown, deleted, and self references', () => {
    const environment = {
      habits: [habit('gone', 'float', 1)],
      metrics: [metric('self', '{metric:self}')],
      selfMetricId: 'self'
    };

    expect(analyzeFormula('{habit:missing} + 1', environment).isValid).toBe(false);
    expect(analyzeFormula('{habit:gone} + 1', environment).isValid).toBe(false);
    expect(analyzeFormula('{metric:self} + 1', environment).isValid).toBe(false);
  });

  it('flags dependencies on deleted metrics', () => {
    const environment = {
      habits: [],
      metrics: [metric('old', '1', 1)],
      selfMetricId: 'current'
    };
    const result = analyzeFormula('{metric:old} + 1', environment);

    expect(result.isValid).toBe(false);
    expect(result.errors.some((error) => error.message.includes('deleted'))).toBe(true);
  });

  it('keeps formulas valid across habit and metric renames', () => {
    const formula = '{habit:a} + {metric:b}';
    const parsed = parseFormula(formula);
    expect(parsed.ast).not.toBeNull();
    if (!parsed.ast) throw new Error('Expected a parsed AST');
    const references = extractReferences(parsed.ast);

    const before = analyzeFormula(formula, {
      habits: [habit('a', 'float', 0, 'Old habit name')],
      metrics: [metric('b', '1', 0, 'Old metric name')],
      selfMetricId: 'current'
    });
    const after = analyzeFormula(formula, {
      habits: [habit('a', 'float', 0, 'Renamed habit')],
      metrics: [metric('b', '1', 0, 'Renamed metric')],
      selfMetricId: 'current'
    });

    expect(formatReferences(references)).toEqual(['habit:a', 'metric:b']);
    expect(before.isValid).toBe(true);
    expect(after.isValid).toBe(true);
    expect(before.type).toBe(after.type);
  });
});

function formatReferences(references: ReturnType<typeof extractReferences>): string[] {
  return references.map(referenceKey);
}

describe('Formula cycle detection', () => {
  it('finds direct and indirect cycles', () => {
    expect(detectMetricCycle('a', new Map([['a', '{metric:a}']]))).toEqual(['a', 'a']);
    expect(
      detectMetricCycle(
        'a',
        new Map([
          ['a', '{metric:b}'],
          ['b', '{metric:c}'],
          ['c', '{metric:a}']
        ])
      )
    ).toEqual(['a', 'b', 'c', 'a']);
  });

  it('accepts acyclic dependency chains', () => {
    expect(
      detectMetricCycle(
        'a',
        new Map([
          ['a', '{metric:b} + 1'],
          ['b', '2']
        ])
      )
    ).toBeNull();
  });

  it('blocks saving a formula that introduces a cycle', () => {
    const environment = {
      habits: [],
      metrics: [metric('a', '{metric:b}'), metric('b', '{metric:a}')],
      selfMetricId: 'a'
    };

    const result = analyzeFormula('{metric:b}', environment);
    expect(result.isValid).toBe(false);
    expect(result.errors.some((error) => error.message.includes('cycle'))).toBe(true);
  });
});

describe('Derived metric evaluation', () => {
  const date = '2026-12-06';

  it('uses logs first, then the habit statistical default, then missing', () => {
    const withLog = makeSource({
      habits: [{ id: 'steps', default_value: 1000 }],
      metrics: [{ id: 'score', formula: '{habit:steps}', config_json: '{}' }],
      logs: { [`steps:${date}`]: 2500 }
    });
    expect(evaluateDerivedMetricForDate('score', date, withLog)).toBe(2500);

    const withoutLog = makeSource({
      habits: [{ id: 'steps', default_value: 1000 }],
      metrics: [{ id: 'score', formula: '{habit:steps}', config_json: '{}' }]
    });
    expect(evaluateDerivedMetricForDate('score', date, withoutLog)).toBe(1000);

    const missing = makeSource({
      habits: [{ id: 'steps', default_value: null }],
      metrics: [{ id: 'score', formula: '{habit:steps}', config_json: '{}' }]
    });
    expect(evaluateDerivedMetricForDate('score', date, missing)).toBeNull();
  });

  it('applies the metric default when the raw result is missing', () => {
    const source = makeSource({
      habits: [{ id: 'steps', default_value: null }],
      metrics: [
        { id: 'score', formula: '{habit:steps} + 1', config_json: JSON.stringify({ default_value: 7 }) }
      ]
    });
    expect(evaluateDerivedMetricForDate('score', date, source)).toBe(7);
  });

  it('uses a resolved referenced metric as an operand', () => {
    const source = makeSource({
      habits: [{ id: 'steps', default_value: 2 }],
      metrics: [
        { id: 'first', formula: '{habit:steps} * 10', config_json: '{}' },
        { id: 'second', formula: '{metric:first} + 1', config_json: '{}' },
        {
          id: 'defaulted',
          formula: '10 / 0',
          config_json: JSON.stringify({ default_value: 4 })
        },
        { id: 'usesDefault', formula: '{metric:defaulted} + 1', config_json: '{}' }
      ]
    });

    expect(evaluateDerivedMetricForDate('second', date, source)).toBe(21);
    expect(evaluateDerivedMetricForDate('usesDefault', date, source)).toBe(5);
  });

  it('treats division by zero and missing operands as missing', () => {
    const source = makeSource({
      metrics: [
        { id: 'divide', formula: '10 / 0', config_json: '{}' },
        { id: 'missing', formula: '{habit:none} + 1', config_json: '{}' }
      ]
    });

    expect(evaluateDerivedMetricForDate('divide', date, source)).toBeNull();
    expect(evaluateDerivedMetricForDate('missing', date, source)).toBeNull();
  });

  it('short-circuits logical operators with a missing operand', () => {
    const source = makeSource({
      habits: [
        { id: 'falseValue', default_value: 0 },
        { id: 'trueValue', default_value: 1 },
        { id: 'missingValue', default_value: null }
      ],
      metrics: [
        { id: 'andFalse', formula: '{habit:falseValue} && {habit:missingValue}', config_json: '{}' },
        { id: 'orTrue', formula: '{habit:trueValue} || {habit:missingValue}', config_json: '{}' },
        { id: 'orUnknown', formula: '{habit:falseValue} || {habit:missingValue}', config_json: '{}' },
        { id: 'andUnknown', formula: '{habit:trueValue} && {habit:missingValue}', config_json: '{}' }
      ]
    });

    expect(evaluateDerivedMetricForDate('andFalse', date, source)).toBe(0);
    expect(evaluateDerivedMetricForDate('orTrue', date, source)).toBe(1);
    expect(evaluateDerivedMetricForDate('orUnknown', date, source)).toBeNull();
    expect(evaluateDerivedMetricForDate('andUnknown', date, source)).toBeNull();
  });

  it('treats references to deleted habits and metrics as missing', () => {
    const source = makeSource({
      habits: [{ id: 'oldHabit', default_value: 5, deleted: 1 }],
      metrics: [
        { id: 'oldMetric', formula: '3', config_json: '{}', deleted: 1 },
        {
          id: 'results',
          formula: '{habit:oldHabit} + {metric:oldMetric}',
          config_json: JSON.stringify({ default_value: 9 })
        }
      ]
    });

    expect(evaluateDerivedMetricForDate('results', date, source)).toBe(9);
  });
});
