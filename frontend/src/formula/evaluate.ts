import { parseDerivedMetricConfig } from '../types';
import { parseFormula } from './parser';
import type { FormulaAstNode, FormulaEvaluationSource, FormulaReference } from './types';

type ReferenceValueResolver = (reference: FormulaReference) => number | null;

function finiteOrNull(value: number | null): number | null {
  return value !== null && Number.isFinite(value) ? value : null;
}

/**
 * Evaluate a parsed formula.
 *
 * Missing values are represented as `null` and propagate through arithmetic
 * and comparisons. Logical operators short-circuit where the result is already
 * determined (`0 && missing -> 0`, `1 || missing -> 1`).
 */
export function evaluateFormulaAst(
  ast: FormulaAstNode,
  resolveReference: ReferenceValueResolver
): number | null {
  switch (ast.kind) {
    case 'number':
      return finiteOrNull(ast.value);

    case 'reference':
      return finiteOrNull(resolveReference(ast.reference));

    case 'unary': {
      const operand = evaluateFormulaAst(ast.operand, resolveReference);
      if (operand === null) return null;
      return finiteOrNull(ast.operator === '-' ? -operand : operand);
    }

    case 'arithmetic': {
      const left = evaluateFormulaAst(ast.left, resolveReference);
      const right = evaluateFormulaAst(ast.right, resolveReference);
      if (left === null || right === null) return null;

      switch (ast.operator) {
        case '+':
          return finiteOrNull(left + right);
        case '-':
          return finiteOrNull(left - right);
        case '*':
          return finiteOrNull(left * right);
        case '/':
          // Division by zero is missing rather than Infinity/NaN.
          return right === 0 ? null : finiteOrNull(left / right);
      }
    }

    case 'comparison': {
      const left = evaluateFormulaAst(ast.left, resolveReference);
      const right = evaluateFormulaAst(ast.right, resolveReference);
      if (left === null || right === null) return null;

      switch (ast.operator) {
        case '<':
          return left < right ? 1 : 0;
        case '<=':
          return left <= right ? 1 : 0;
        case '>':
          return left > right ? 1 : 0;
        case '>=':
          return left >= right ? 1 : 0;
        case '==':
          return left === right ? 1 : 0;
        case '!=':
          return left !== right ? 1 : 0;
      }
    }

    case 'logical': {
      const left = evaluateFormulaAst(ast.left, resolveReference);
      if (left === null) return null;

      if (ast.operator === '&&') {
        if (left === 0) return 0;
        const right = evaluateFormulaAst(ast.right, resolveReference);
        if (right === null) return null;
        return right === 0 ? 0 : 1;
      }

      if (left !== 0) return 1;
      const right = evaluateFormulaAst(ast.right, resolveReference);
      if (right === null) return null;
      return right !== 0 ? 1 : 0;
    }
  }
}

/**
 * Resolve a habit's value on a date: active log, then statistical default,
 * then missing. Deleted habits always resolve to missing.
 */
export function resolveHabitValueForDate(
  habitId: string,
  date: string,
  source: FormulaEvaluationSource
): number | null {
  const habit = source.habits.get(habitId);
  if (!habit || (habit.deleted ?? 0) !== 0) return null;

  const logged = source.getLogValue(habitId, date);
  if (logged !== null) return logged;
  return habit.default_value;
}

/**
 * Evaluate a derived metric for one date, applying defaults and dependency
 * resolution:
 *
 * - habit operands use the active log, then the habit default, then missing;
 * - metric operands use the referenced metric's resolved value;
 * - a metric's own `default_value` replaces a missing raw result.
 */
export function evaluateDerivedMetricForDate(
  metricId: string,
  date: string,
  source: FormulaEvaluationSource
): number | null {
  const cache = new Map<string, number | null>();
  const visiting = new Set<string>();

  function resolveMetric(id: string): number | null {
    if (cache.has(id)) return cache.get(id) ?? null;

    const metric = source.metrics.get(id);
    if (!metric || (metric.deleted ?? 0) !== 0) return null;
    if (visiting.has(id)) return null;

    visiting.add(id);
    const parsed = parseFormula(metric.formula);
    const raw = parsed.ast
      ? evaluateFormulaAst(parsed.ast, (reference) => {
          if (reference.kind === 'habit') {
            return resolveHabitValueForDate(reference.id, date, source);
          }
          return resolveMetric(reference.id);
        })
      : null;
    visiting.delete(id);

    const resolved =
      raw !== null ? raw : parseDerivedMetricConfig(metric.config_json).default_value;
    cache.set(id, resolved);
    return resolved;
  }

  return resolveMetric(metricId);
}
