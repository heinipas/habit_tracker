# Derived Metrics and Formula Requirements

## Definition and editing

Derived metrics are named, unit-labelled calculated values. They are edited in **Manage
Habits** and evaluated per calendar date for Analytics; they cannot be logged directly.
Each metric has a formula and a `config_json` supporting optional `default_value`,
`min_value`, `max_value`, and `color`.

The editor offers a selector to insert references to active habits and other derived
metrics, operator insertion buttons, a live parse/type preview, and validation errors.
References use stable IDs, not names:

- `{habit:<uuid>}` — a habit's value on the evaluated date.
- `{metric:<uuid>}` — another derived metric's value on the evaluated date.

Renaming an entity does not alter its ID or invalidate formulas that reference it.

## Formula language

Supported values are finite decimal numbers and stable reference tokens. Supported
operators:

| Precedence, high to low | Operators |
|---|---|
| Primary/grouping | Numeric literal, reference, parentheses |
| Unary | `+`, `-` |
| Multiplicative | `*`, `/` |
| Additive | `+`, `-` |
| Comparison | `<`, `<=`, `>`, `>=`, `==`, `!=` |
| Logical AND | `&&` |
| Logical OR | `||` |

Operators at each binary level are parsed left-associatively. Arithmetic accepts numeric
and binary operands; binary values participate as `1` or `0`, and arithmetic results
are numeric. Unary `+` and `-` also accept binary operands and produce numeric results.
Comparisons require operands of the same type and return binary. Logical operators
require binary operands and return binary. Binary results are represented as `1` (true)
or `0` (false).

For numeric references `a`, `b`, and `c`, `(a + b) > c` is valid and returns binary.
`(a > b) + c` is also valid and returns numeric because the binary comparison result is
used as `1` or `0`. Parentheses group expressions but do not convert their result types.

Functions, exponentiation, strings, and explicit casts are not part of the current
formula language.

## Validation and dependency rules

A formula must be non-empty, syntactically valid, and have a determinable result type.
Saving rejects:

- Unknown, soft-deleted, or self references.
- References to a deleted metric.
- Type-incompatible arithmetic, logical, or comparison operands.
- A direct or indirect dependency cycle.

Result type is inferred from the root formula node and is not stored separately. A
comparison or logical expression is binary; arithmetic and numeric literals are
numeric.

## Per-date evaluation and missing data

For a habit reference on a date:

1. Use its active recorded log if present.
2. Otherwise use its statistical `default_value` if non-null.
3. Otherwise the value is missing.

A referenced metric is recursively evaluated on the same date, including its own
configured default if its formula result is missing. The outer metric's
`config_json.default_value` is applied only when its own raw formula result is missing.
Thus missing operands normally make arithmetic results missing; defaults on referenced
entities can supply operands first.

Division by zero and non-finite results are missing. Logical AND/OR short-circuit when
the known operand determines the result (`false && missing` is false;
`true || missing` is true); otherwise a missing operand yields missing.
References to deleted entities resolve as missing during evaluation, even though saving
a new formula that references them is rejected.

Metric `min_value` / `max_value` are visual-scale settings, not evaluation constraints
or result clamps. Metric color is used for Analytics cell/bar styling when configured.

## Tests

- `frontend/src/test/formula.test.ts`: syntax, precedence, stable references, type
  inference, errors, cycle detection, evaluation, missing/default behavior.
- `frontend/src/test/derivedMetrics.test.ts`: CRUD, config normalization, reference
  validation, cycles, and referrer discovery.
- `frontend/src/test/analytics.test.ts`: evaluation of derived values and metric
  defaults through the Analytics dataset.
