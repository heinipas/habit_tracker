import {
  extractReferences,
  inferFormulaType,
  parseFormula,
  referenceKey
} from './parser';
import type {
  FormulaEnvironment,
  FormulaError,
  FormulaHabitInfo,
  FormulaMetricInfo,
  FormulaReference,
  FormulaReferenceDetail,
  FormulaReferenceStatus,
  FormulaValidationResult,
  FormulaValueType
} from './types';

interface ReferenceLookup {
  status: FormulaReferenceStatus;
  name: string | null;
  emoji: string | null;
}

/**
 * Validate a formula against the current habits and derived metrics.
 *
 * This covers syntax, unknown/deleted/self references, type inference, and
 * dependency cycles. The result is safe to drive the live status shown while
 * authoring a derived metric.
 */
export function analyzeFormula(
  formula: string,
  environment: FormulaEnvironment
): FormulaValidationResult {
  const parsed = parseFormula(formula);
  if (!parsed.ast) {
    return {
      ast: null,
      type: null,
      references: [],
      errors: parsed.errors,
      isValid: false
    };
  }

  const habits = new Map<string, FormulaHabitInfo>(
    environment.habits.map((habit) => [habit.id, habit])
  );
  const metrics = new Map<string, FormulaMetricInfo>(
    environment.metrics.map((metric) => [metric.id, metric])
  );

  const errors: FormulaError[] = [...parsed.errors];
  const references = extractReferences(parsed.ast).map((reference): FormulaReferenceDetail => {
    const lookup = lookupReference(reference, habits, metrics, environment.selfMetricId);
    if (lookup.status === 'missing') {
      errors.push({
        message: `Unknown ${describeKind(reference.kind)} reference "${reference.id}".`
      });
    } else if (lookup.status === 'deleted') {
      errors.push({
        message: `The formula refers to a deleted ${describeKind(reference.kind)}.`
      });
    } else if (lookup.status === 'self') {
      errors.push({ message: 'A derived metric cannot reference itself.' });
    }
    return { reference, ...lookup };
  });

  const typeResult = inferFormulaType(parsed.ast, (reference) => {
    // Missing/deleted/self references are already reported above. Fall back to
    // numeric here so we do not spam a second, redundant resolution error.
    return resolveReferenceType(reference, habits, metrics, environment.selfMetricId, new Set()) ?? 'numeric';
  });
  errors.push(...typeResult.errors);

  const cycle = detectMetricCycle(
    environment.selfMetricId,
    formulasById(metrics, environment.selfMetricId, formula)
  );
  if (cycle) {
    errors.push({
      message: `Dependency cycle detected: ${cycle
        .map((id) => metrics.get(id)?.name || id)
        .join(' \u2192 ')}.`
    });
  }

  const uniqueErrors = dedupeErrors(errors);
  return {
    ast: parsed.ast,
    type: typeResult.type,
    references,
    errors: uniqueErrors,
    isValid: uniqueErrors.length === 0
  };
}

function describeKind(kind: FormulaReference['kind']): string {
  return kind === 'habit' ? 'habit' : 'derived metric';
}

function lookupReference(
  reference: FormulaReference,
  habits: ReadonlyMap<string, FormulaHabitInfo>,
  metrics: ReadonlyMap<string, FormulaMetricInfo>,
  selfMetricId: string | undefined
): ReferenceLookup {
  if (reference.kind === 'habit') {
    const habit = habits.get(reference.id);
    if (!habit) return { status: 'missing', name: null, emoji: null };
    return {
      status: habit.deleted === 0 ? 'active' : 'deleted',
      name: habit.name ?? null,
      emoji: habit.emoji ?? null
    };
  }

  const metric = metrics.get(reference.id);
  if (selfMetricId === reference.id) {
    return {
      status: 'self',
      name: metric?.name ?? null,
      emoji: metric?.emoji ?? null
    };
  }
  if (!metric) return { status: 'missing', name: null, emoji: null };
  return {
    status: metric.deleted === 0 ? 'active' : 'deleted',
    name: metric.name ?? null,
    emoji: metric.emoji ?? null
  };
}

function resolveReferenceType(
  reference: FormulaReference,
  habits: ReadonlyMap<string, FormulaHabitInfo>,
  metrics: ReadonlyMap<string, FormulaMetricInfo>,
  selfMetricId: string | undefined,
  visiting: Set<string>
): FormulaValueType | null {
  if (reference.kind === 'habit') {
    const habit = habits.get(reference.id);
    if (!habit || habit.deleted !== 0) return null;
    return habit.data_type === 'binary' ? 'binary' : 'numeric';
  }

  if (selfMetricId === reference.id) return null;

  const metric = metrics.get(reference.id);
  if (!metric || metric.deleted !== 0 || visiting.has(metric.id)) return null;

  const parsed = parseFormula(metric.formula);
  if (!parsed.ast) return null;

  visiting.add(metric.id);
  const result = inferFormulaType(parsed.ast, (nested) =>
    resolveReferenceType(nested, habits, metrics, selfMetricId, visiting)
  );
  visiting.delete(metric.id);
  return result.type;
}

function formulasById(
  metrics: ReadonlyMap<string, FormulaMetricInfo>,
  selfMetricId?: string,
  selfFormula?: string
): Map<string, string> {
  const formulas = new Map<string, string>();
  for (const metric of metrics.values()) {
    formulas.set(metric.id, metric.formula);
  }
  if (selfMetricId && selfFormula !== undefined) {
    formulas.set(selfMetricId, selfFormula);
  }
  return formulas;
}

/**
 * Walk derived-metric dependencies from `startId` and return the first cycle
 * path (with the repeated node at the end), or `null` when the graph is acyclic.
 */
export function detectMetricCycle(
  startId: string | undefined,
  formulas: ReadonlyMap<string, string>
): string[] | null {
  if (!startId) return null;

  const visiting = new Set<string>();
  const path: string[] = [];

  function visit(id: string): string[] | null {
    if (visiting.has(id)) {
      const cycleStart = path.indexOf(id);
      return [...path.slice(cycleStart), id];
    }

    visiting.add(id);
    path.push(id);

    const formula = formulas.get(id);
    if (formula) {
      const parsed = parseFormula(formula);
      if (parsed.ast) {
        for (const reference of extractReferences(parsed.ast)) {
          if (reference.kind !== 'metric') continue;
          const cycle = visit(reference.id);
          if (cycle) return cycle;
        }
      }
    }

    path.pop();
    visiting.delete(id);
    return null;
  }

  return visit(startId);
}

/** Parse a formula and return its references, or an empty list when invalid. */
export function referencesInFormula(formula: string): FormulaReference[] {
  const parsed = parseFormula(formula);
  return parsed.ast ? extractReferences(parsed.ast) : [];
}

/** Active metrics whose formula contains the given reference. */
export function findReferencingMetrics(
  reference: FormulaReference,
  metrics: readonly FormulaMetricInfo[]
): FormulaMetricInfo[] {
  const key = referenceKey(reference);
  return metrics.filter(
    (metric) =>
      metric.deleted === 0 &&
      referencesInFormula(metric.formula).some((candidate) => referenceKey(candidate) === key)
  );
}

function dedupeErrors(errors: readonly FormulaError[]): FormulaError[] {
  const seen = new Set<string>();
  const unique: FormulaError[] = [];
  for (const error of errors) {
    const key = `${error.position ?? ''}:${error.message}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(error);
  }
  return unique;
}
