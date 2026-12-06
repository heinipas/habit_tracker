import type {
  FormulaArithmeticOperator,
  FormulaAstNode,
  FormulaComparisonOperator,
  FormulaError,
  FormulaParseResult,
  FormulaReference,
  FormulaToken,
  FormulaTokenizeResult,
  FormulaTypeResult,
  FormulaValueType,
  ReferenceTypeResolver
} from './types';

const MULTI_CHAR_OPERATORS = ['<=', '>=', '==', '!=', '&&', '||'] as const;
const SINGLE_CHAR_OPERATORS = ['+', '-', '*', '/', '<', '>'] as const;
const COMPARISON_OPERATORS: readonly FormulaComparisonOperator[] = [
  '<',
  '<=',
  '>',
  '>=',
  '==',
  '!='
];
const ARITHMETIC_OPERATORS: readonly FormulaArithmeticOperator[] = ['+', '-', '*', '/'];
const UNARY_OPERATORS: readonly ('+' | '-')[] = ['+', '-'];

export function referenceKey(reference: FormulaReference): string {
  return `${reference.kind}:${reference.id}`;
}

export function formatReferenceToken(reference: FormulaReference): string {
  return `{${reference.kind}:${reference.id}}`;
}

/**
 * Split a formula into numbers, stable ID tokens, operators, and parentheses.
 * Tokenizing never throws; malformed input is reported through `errors`.
 */
export function tokenizeFormula(source: string): FormulaTokenizeResult {
  const tokens: FormulaToken[] = [];
  const errors: FormulaError[] = [];

  let position = 0;
  while (position < source.length) {
    const char = source[position];

    if (/\s/.test(char)) {
      position++;
      continue;
    }

    if (char === '{') {
      const habitPrefix = '{habit:';
      const metricPrefix = '{metric:';
      const prefix = source.startsWith(habitPrefix, position)
        ? habitPrefix
        : source.startsWith(metricPrefix, position)
          ? metricPrefix
          : null;

      if (!prefix) {
        errors.push({
          message: 'Unknown reference token. Use {habit:<id>} or {metric:<id>}.',
          position
        });
        position++;
        continue;
      }

      const closing = source.indexOf('}', position + prefix.length);
      if (closing === -1) {
        errors.push({ message: 'Unclosed reference token.', position });
        break;
      }

      const id = source.slice(position + prefix.length, closing).trim();
      if (!id) {
        errors.push({ message: 'Reference token is missing an id.', position });
        position = closing + 1;
        continue;
      }

      tokens.push({
        type: 'reference',
        reference: { kind: prefix === habitPrefix ? 'habit' : 'metric', id },
        raw: source.slice(position, closing + 1),
        position
      });
      position = closing + 1;
      continue;
    }

    const numberMatch = /^(?:\d+(?:\.\d*)?|\.\d+)/.exec(source.slice(position));
    if (numberMatch) {
      const raw = numberMatch[0];
      const value = Number(raw);
      if (!Number.isFinite(value)) {
        errors.push({ message: 'Numeric literal must be finite.', position });
        position += raw.length;
        continue;
      }
      tokens.push({ type: 'number', value, raw, position });
      position += raw.length;
      continue;
    }

    const multiChar = MULTI_CHAR_OPERATORS.find((operator) =>
      source.startsWith(operator, position)
    );
    if (multiChar) {
      tokens.push({ type: 'operator', value: multiChar, position });
      position += multiChar.length;
      continue;
    }

    if ((SINGLE_CHAR_OPERATORS as readonly string[]).includes(char)) {
      tokens.push({ type: 'operator', value: char, position });
      position++;
      continue;
    }

    if (char === '(') {
      tokens.push({ type: 'leftParen', position });
      position++;
      continue;
    }

    if (char === ')') {
      tokens.push({ type: 'rightParen', position });
      position++;
      continue;
    }

    errors.push({ message: `Unexpected character "${char}".`, position });
    position++;
  }

  return { tokens, errors };
}

function describeToken(token: FormulaToken): string {
  switch (token.type) {
    case 'number':
      return `number "${token.raw}"`;
    case 'reference':
      return `reference "${token.raw}"`;
    case 'operator':
      return `operator "${token.value}"`;
    case 'leftParen':
      return 'opening parenthesis';
    case 'rightParen':
      return 'closing parenthesis';
  }
}

class FormulaParser {
  private index = 0;
  private readonly errors: FormulaError[] = [];

  constructor(private readonly tokens: FormulaToken[]) {}

  parse(): FormulaParseResult {
    if (this.tokens.length === 0) {
      this.errors.push({ message: 'Formula is empty.' });
      return { ast: null, errors: this.errors };
    }

    const ast = this.parseOr();
    if (ast && this.index < this.tokens.length) {
      const token = this.tokens[this.index];
      this.errors.push({
        message: `Unexpected ${describeToken(token)}.`,
        position: token.position
      });
    }

    return { ast: this.errors.length === 0 ? ast : null, errors: this.errors };
  }

  private consumeOperator(operator: string): FormulaToken | null {
    const token = this.tokens[this.index];
    if (token?.type === 'operator' && token.value === operator) {
      this.index++;
      return token;
    }
    return null;
  }

  private consumeAnyOperator<T extends string>(
    operators: readonly T[]
  ): { value: T; position: number } | null {
    const token = this.tokens[this.index];
    if (token?.type === 'operator' && (operators as readonly string[]).includes(token.value)) {
      this.index++;
      return { value: token.value as T, position: token.position };
    }
    return null;
  }

  private parseOr(): FormulaAstNode | null {
    let left = this.parseAnd();
    while (left) {
      const operator = this.consumeOperator('||');
      if (!operator) break;
      const right = this.parseAnd();
      if (!right) return null;
      left = {
        kind: 'logical',
        operator: '||',
        left,
        right,
        position: operator.position
      };
    }
    return left;
  }

  private parseAnd(): FormulaAstNode | null {
    let left = this.parseComparison();
    while (left) {
      const operator = this.consumeOperator('&&');
      if (!operator) break;
      const right = this.parseComparison();
      if (!right) return null;
      left = {
        kind: 'logical',
        operator: '&&',
        left,
        right,
        position: operator.position
      };
    }
    return left;
  }

  private parseComparison(): FormulaAstNode | null {
    let left = this.parseAdditive();
    while (left) {
      const operator = this.consumeAnyOperator(COMPARISON_OPERATORS);
      if (!operator) break;
      const right = this.parseAdditive();
      if (!right) return null;
      left = {
        kind: 'comparison',
        operator: operator.value as FormulaComparisonOperator,
        left,
        right,
        position: operator.position
      };
    }
    return left;
  }

  private parseAdditive(): FormulaAstNode | null {
    let left = this.parseMultiplicative();
    while (left) {
      const operator = this.consumeAnyOperator(
        ARITHMETIC_OPERATORS.filter((value) => value === '+' || value === '-')
      );
      if (!operator) break;
      const right = this.parseMultiplicative();
      if (!right) return null;
      left = {
        kind: 'arithmetic',
        operator: operator.value as FormulaArithmeticOperator,
        left,
        right,
        position: operator.position
      };
    }
    return left;
  }

  private parseMultiplicative(): FormulaAstNode | null {
    let left = this.parseUnary();
    while (left) {
      const operator = this.consumeAnyOperator(
        ARITHMETIC_OPERATORS.filter((value) => value === '*' || value === '/')
      );
      if (!operator) break;
      const right = this.parseUnary();
      if (!right) return null;
      left = {
        kind: 'arithmetic',
        operator: operator.value as FormulaArithmeticOperator,
        left,
        right,
        position: operator.position
      };
    }
    return left;
  }

  private parseUnary(): FormulaAstNode | null {
    const operator = this.consumeAnyOperator(UNARY_OPERATORS);
    if (!operator) return this.parsePrimary();

    const operand = this.parseUnary();
    if (!operand) return null;
    return {
      kind: 'unary',
      operator: operator.value as '+' | '-',
      operand,
      position: operator.position
    };
  }

  private parsePrimary(): FormulaAstNode | null {
    const token = this.tokens[this.index];
    if (!token) {
      const previous = this.tokens[this.tokens.length - 1];
      this.errors.push({
        message: 'Unexpected end of formula.',
        position: previous ? previous.position : 0
      });
      return null;
    }

    switch (token.type) {
      case 'number':
        this.index++;
        return { kind: 'number', value: token.value, position: token.position };
      case 'reference':
        this.index++;
        return {
          kind: 'reference',
          reference: token.reference,
          position: token.position
        };
      case 'leftParen': {
        this.index++;
        const expression = this.parseOr();
        if (!expression) return null;
        const closing = this.tokens[this.index];
        if (closing?.type !== 'rightParen') {
          this.errors.push({
            message: 'Expected a closing parenthesis.',
            position: closing ? closing.position : token.position
          });
          return null;
        }
        this.index++;
        return expression;
      }
      case 'rightParen':
      case 'operator':
        this.errors.push({
          message: `Unexpected ${describeToken(token)}.`,
          position: token.position
        });
        return null;
    }
  }
}

/** Parse a formula into an AST. Syntax errors produce `ast: null`. */
export function parseFormula(source: string): FormulaParseResult {
  const tokenized = tokenizeFormula(source);
  if (tokenized.errors.length > 0) {
    return { ast: null, errors: tokenized.errors };
  }
  return new FormulaParser(tokenized.tokens).parse();
}

/**
 * Infer the result type of an AST using the types of referenced habits/metrics.
 * Reference resolution failures are reported as type errors.
 */
export function inferFormulaType(
  ast: FormulaAstNode,
  resolveReferenceType: ReferenceTypeResolver
): FormulaTypeResult {
  const errors: FormulaError[] = [];

  function visit(node: FormulaAstNode): FormulaValueType | null {
    switch (node.kind) {
      case 'number':
        return 'numeric';

      case 'reference': {
        const type = resolveReferenceType(node.reference);
        if (!type) {
          errors.push({
            message: `Reference "${formatReferenceToken(node.reference)}" cannot be resolved.`,
            position: node.position
          });
          return null;
        }
        return type;
      }

      case 'unary': {
        const operand = visit(node.operand);
        if (!operand) return null;
        if (operand !== 'numeric') {
          errors.push({
            message: `Unary "${node.operator}" requires a numeric operand.`,
            position: node.position
          });
          return null;
        }
        return 'numeric';
      }

      case 'arithmetic': {
        const left = visit(node.left);
        const right = visit(node.right);
        if (!left || !right) return null;
        if (left !== 'numeric' || right !== 'numeric') {
          errors.push({
            message: `Operator "${node.operator}" requires numeric operands.`,
            position: node.position
          });
          return null;
        }
        return 'numeric';
      }

      case 'comparison': {
        const left = visit(node.left);
        const right = visit(node.right);
        if (!left || !right) return null;
        if (left !== right) {
          errors.push({
            message:
              'Comparison operands must both be numeric or both be binary.',
            position: node.position
          });
          return null;
        }
        return 'binary';
      }

      case 'logical': {
        const left = visit(node.left);
        const right = visit(node.right);
        if (!left || !right) return null;
        if (left !== 'binary' || right !== 'binary') {
          errors.push({
            message: `Operator "${node.operator}" requires binary operands.`,
            position: node.position
          });
          return null;
        }
        return 'binary';
      }
    }
  }

  return { type: visit(ast), errors };
}

/** Extract unique reference tokens from an AST, in left-to-right order. */
export function extractReferences(ast: FormulaAstNode): FormulaReference[] {
  const references = new Map<string, FormulaReference>();

  function visit(node: FormulaAstNode): void {
    switch (node.kind) {
      case 'number':
        return;
      case 'reference':
        references.set(referenceKey(node.reference), node.reference);
        return;
      case 'unary':
        visit(node.operand);
        return;
      case 'arithmetic':
      case 'comparison':
      case 'logical':
        visit(node.left);
        visit(node.right);
        return;
    }
  }

  visit(ast);
  return [...references.values()];
}
