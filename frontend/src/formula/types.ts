/** A formula expression is either numeric or binary (0 / 1 at runtime). */
export type FormulaValueType = 'numeric' | 'binary';

export type FormulaReferenceKind = 'habit' | 'metric';

/** A stable reference token: `{habit:<uuid>}` or `{metric:<uuid>}`. */
export interface FormulaReference {
  kind: FormulaReferenceKind;
  id: string;
}

export interface FormulaError {
  message: string;
  /** Character offset in the source formula, when known. */
  position?: number;
}

export type FormulaArithmeticOperator = '+' | '-' | '*' | '/';
export type FormulaComparisonOperator = '<' | '<=' | '>' | '>=' | '==' | '!=';
export type FormulaLogicalOperator = '&&' | '||';

export type FormulaAstNode =
  | { kind: 'number'; value: number; position: number }
  | { kind: 'reference'; reference: FormulaReference; position: number }
  | { kind: 'unary'; operator: '+' | '-'; operand: FormulaAstNode; position: number }
  | {
      kind: 'arithmetic';
      operator: FormulaArithmeticOperator;
      left: FormulaAstNode;
      right: FormulaAstNode;
      position: number;
    }
  | {
      kind: 'comparison';
      operator: FormulaComparisonOperator;
      left: FormulaAstNode;
      right: FormulaAstNode;
      position: number;
    }
  | {
      kind: 'logical';
      operator: FormulaLogicalOperator;
      left: FormulaAstNode;
      right: FormulaAstNode;
      position: number;
    };

export type FormulaToken =
  | { type: 'number'; value: number; raw: string; position: number }
  | { type: 'reference'; reference: FormulaReference; raw: string; position: number }
  | { type: 'operator'; value: string; position: number }
  | { type: 'leftParen'; position: number }
  | { type: 'rightParen'; position: number };

export interface FormulaTokenizeResult {
  tokens: FormulaToken[];
  errors: FormulaError[];
}

export interface FormulaParseResult {
  ast: FormulaAstNode | null;
  errors: FormulaError[];
}

export type ReferenceTypeResolver = (reference: FormulaReference) => FormulaValueType | null;

export interface FormulaTypeResult {
  type: FormulaValueType | null;
  errors: FormulaError[];
}

export type FormulaReferenceStatus = 'active' | 'missing' | 'deleted' | 'self';

export interface FormulaReferenceDetail {
  reference: FormulaReference;
  status: FormulaReferenceStatus;
  name: string | null;
  emoji: string | null;
}

export interface FormulaValidationResult {
  ast: FormulaAstNode | null;
  type: FormulaValueType | null;
  references: FormulaReferenceDetail[];
  errors: FormulaError[];
  isValid: boolean;
}

/** Minimal habit shape needed for formula type inference and validation. */
export interface FormulaHabitInfo {
  id: string;
  name?: string | null;
  emoji?: string | null;
  /** `binary` or `float`; any non-`binary` value is treated as numeric. */
  data_type: string;
  deleted: number;
}

/** Minimal derived-metric shape needed for formula type inference and validation. */
export interface FormulaMetricInfo {
  id: string;
  name?: string | null;
  emoji?: string | null;
  formula: string;
  config_json?: string | null;
  deleted: number;
}

export interface FormulaEnvironment {
  habits: readonly FormulaHabitInfo[];
  metrics: readonly FormulaMetricInfo[];
  /** Set while editing/saving the metric that owns the formula. */
  selfMetricId?: string;
}

/** Minimal habit shape needed by the evaluator. */
export interface FormulaEvalHabit {
  id: string;
  default_value: number | null;
  deleted?: number;
}

/** Minimal derived-metric shape needed by the evaluator. */
export interface FormulaEvalMetric {
  id: string;
  formula: string;
  config_json?: string | null;
  deleted?: number;
}

export interface FormulaEvaluationSource {
  habits: ReadonlyMap<string, FormulaEvalHabit>;
  metrics: ReadonlyMap<string, FormulaEvalMetric>;
  /** Active log value for a habit/date, or `null` when no log exists. */
  getLogValue: (habitId: string, date: string) => number | null;
}
