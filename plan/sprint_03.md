# Sprint 03 Page-Planning Plan

## Problem and approach

Sprint 03's initial feature list mixes page responsibilities, visualization behavior, derived metrics, and storage design. Refine the scope around the existing app pages while preserving the distinction between source metrics, derived-metric definitions, and transient analysis selections. Record a page-level Sprint 03 draft in `plan/sprint_03.md`; implementation details and database migrations may be included if the review shows they are needed.

## Proposed page scope

- **Daily Tracker (home and logging):** Keep as the canonical logging page. Add a compact seven-calendar-day strip per habit, ending with today, with weekend markers and today's value shown. Numeric day cells open a reusable edit popup; binary cells cycle `missing → done → not done → missing`. Numeric habits may configure min/max bounds for color scaling. Cross out a day with no log when its statistical default is unset; otherwise use the configured default.
- **Manage Habits / Metrics:** Continue to manage habit definitions and their logging/color-scale settings. Add a derived-metric management section here rather than another top-level page. Derived-metric definitions are saved/synced data; formulas can use habits, other derived metrics, numeric constants, arithmetic (`+`, `-`, `*`, `/`), comparisons, and logical operators (`&&`, `||`). Infer the result type from the expression: arithmetic results are numeric; comparison/logical results are binary. Derived metrics also have optional min/max, color, and statistical default value for grid visualization and missing-day handling. References should be stable across renames; validate invalid references and dependency cycles. An unavailable operand or division by zero produces a missing raw derived result; the metric's optional default is applied to missing values for statistics, as with habits.
- **Analytics:** Add one analysis page that selects one habit or derived metric at a time. A simple date picker anchors the displayed period; a year/month/week setting chooses the containing calendar year, month, or week, with no arbitrary start/end range. Keep the selection and display options in memory only. This page must not read or write the `plot_views` table: do not create, update, or delete plot-view rows. Binary metrics use a calendar grid. Numeric metrics can use a grid or a bar plot; only numeric bar plots have a rolling/fixed toggle. For bars, fixed means the containing calendar period and rolling means the same duration ending on the selected date. Highlight the selected day. Mark weekends consistently in every view, including bars. In year grids, use 12 month rows × 31 day columns and make invalid dates (such as February 30) visually distinct from missing data. In month grids, use week rows × 7 weekdays; in week grids, use 1 × 7 days. An absent log has no bar, while an explicitly logged zero remains visibly represented as a recorded zero.
- **History:** Retain as the place to browse and correct older logs; reuse the numeric edit popup where suitable.
- **Settings & Backup:** No Sprint 03 page-scope change.

## Scope decisions and unresolved behavior

- Keep single-metric analysis for the first version.
- Keep metric definitions separate from plot presentation. The analytics page must not store user selections or access the `plot_views` table in this slice.
- Inspect the existing IndexedDB, sync protocol, and server schema for derived metrics before implementation. The `derived_metrics` table is already scaffolded, but do not assume that it is sufficient: add a versioned database migration and keep sync/export formats consistent if formula dependencies or other requirements need schema changes.
- Target requirements are outside this Sprint 03 planning scope and should be handled in a separate planning step.
- Keep the distinction between an invalid calendar cell, an absent log, a logged zero, a missing raw derived result, and a statistical default clear in grids and charts. Define whether defaults are applied when derived metrics are used as formula inputs in the detailed behavior design.
- Keep a shared correction popup as a reusable interaction; do not make analysis itself a logging surface in the first version.

## Todos

1. Draft `plan/sprint_03.md` with the page map, single-metric Analytics scope and visual modes, derived-metric authoring location and formula scope, identified use cases, and explicit deferrals.
2. In a later design step, define detailed screens and specify date-window and grid semantics, default/missing-value display, derived-metric type/reference behavior and edge cases, and any resulting client/server database migrations.
