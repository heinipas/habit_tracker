# Preliminary and Deferred Features

Everything on this page is explicitly unimplemented. These notes are product prompts,
not acceptance criteria. Move a feature into current requirements only after resolving
its open decisions and adding tests.

## Targets — preliminary

The habit config type contains a `target` shape, but there is no target editor or
implemented target behavior. Before implementation, decide:

- Whether targets apply to habits, derived metrics, or both, and what they mean for
  binary values.
- Supported cadence and comparison operators.
- How missing days and partial periods are treated.
- Whether targets appear in grids, bars, summaries, or all of these.
- How a target's value scales when a bar resolution differs from its native cadence,
  and whether completion rates are calculated per cadence, selected range, or both.

### Initial proposal to preserve for later design

The original setup proposed a target shaped like
`{ value, period: 'daily' | 'weekly' | 'monthly', operator: 'gte' | 'lte' }` for
habits and derived metrics. It also suggested proportional scaling: for example, a
weekly limit of 3 would be 3/7 per day, 3 for a weekly sum or rolling seven-day sum,
and `3 * days / 7` for a monthly sum. Proposed completion reporting included both
native-cadence success (such as the percentage of full weeks meeting a weekly limit)
and selected-range total versus its scaled target.

These are retained as design input only. Scope, data shape, partial-period behavior,
averaging/rolling semantics, and completion-rate definitions still need agreement.
Do not treat examples from superseded sprint plans as decided behavior.

## Saved plot views and dashboard — preliminary

`plot_views` rows are part of the local schema, backup, and sync, but the application
does not create, edit, or render plot views. Analytics remains a single-metric explorer;
its current configuration is only remembered locally in the browser.

Before adding saved views, decide:

- Whether a view contains one metric or several.
- Whether the dashboard is a separate page or saved configurations live in Analytics.
- Supported chart types, axes, aggregation, date range, sorting, and optional targets.
- How unavailable/deleted metrics are handled by existing views.

Multi-metric charts, dual axes, line/scatter charts, and arbitrary date ranges are also
deferred. Do not implement them as part of the current Analytics contract.

## Formula extensions — deferred

Current formulas intentionally omit functions, exponentiation, strings, casts, and
implicit conversion between binary and numeric types. Any extension needs an explicit
syntax, type-checking, missing-value, and migration/sync compatibility requirement.

Derived metrics are calculated values and are not directly logged.
