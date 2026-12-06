# Sprint 03 Implementation Plan: Daily Review, Derived Metrics & Single-Metric Analytics

This plan is the source of truth for Sprint 03. `plan/initial_plan.md` is background
context only; where they differ, this document wins.

## 1. Goals

Deliver three user-facing capabilities with minimal expansion of the existing page model:

1. A compact seven-day review strip on the Daily Tracker.
2. Derived-metric authoring in Manage Habits / Metrics.
3. A single-metric Analytics page with calendar grids and numeric bars.

Keep analytics selections transient, keep metric definitions separate from presentation,
and do **not** read or write `plot_views` in this sprint.

## 2. Verified current baseline

- Tabs are `Daily Tracker`, `Manage Habits`, `History`, `Settings & Backup`
  ([`App.tsx`](../frontend/src/App.tsx:12)).
- `derived_metrics` already exists client-side and server-side with `formula` and
  `config_json` ([`derived.ts`](../frontend/src/types/derived.ts:1),
  [`db.py`](../backend/app/db.py:33)), but there is no formula engine or derived-metric UI.
- No chart library or formula parser is installed yet
  ([`package.json`](../frontend/package.json:12)).
- `plot_views` and sync/export already support derived-metric definitions
  ([`sync.py`](../backend/app/sync.py:22), [`export.ts`](../frontend/src/types/export.ts:6)).
- Existing History editing uses an inline number input
  ([`RecentLogsTable.tsx`](../frontend/src/components/history/RecentLogsTable.tsx:79)).

## 3. Resolved decisions

| Topic | Decision |
|---|---|
| Seven-day strip anchor | Seven days ending on the tracker's **selected date**. |
| Week start | **Monday**; Saturday/Sunday are weekends. |
| Tracker strip contents | The strip replaces the inline tracker widgets; numeric counter/preset controls move into the shared popup. |
| Today marker | **Not shown** in the tracker strip. |
| Unlogged cell styling | Dashed border whenever no log exists, even when a statistical default supplies the displayed value. |
| Tracker container styling | No whole-habit presence shading and no weekend cell shading; weekends are marked only by bold Sa/Su initials. |
| Tracker reordering | Move controls stay hidden until **Edit order** is activated. |
| Popup actions | Icon-only Save (✓), Clear/Missing (∅), and Cancel (✕) buttons. |
| Numeric cell color | Background alpha is transparent at/below `min` and scales toward the habit color at `max`; values are never clamped. |
| Binary cell color | Habit color fills ticked cells only; tick/cross glyphs use black/white contrast. An undefined color leaves cells unfilled. |
| Formula references | Store **stable ID tokens**; display names in the UI. |
| Missing operands | Use the habit/metric **statistical default** when no log exists; otherwise missing. |
| Formula typing | Arithmetic is numeric, comparisons/logical are binary. Binary↔numeric mixing is rejected (e.g. `(a > b) + c`), but numeric arithmetic inside a comparison (e.g. `(a + b) > c`) is valid. |
| Bar resolution | Configurable: year → month/week/day, month → week/day, week → day. Bars only; grids use fixed period layouts. |
| Bar window | `fixed | rolling` is available only at day resolution. Month/week resolutions always use the fixed containing period; rolling windows are not meaningful for coarse buckets. |
| Bar color | All bars use the selected habit or derived-metric color. Weekend bars use a slightly darker shade of that color. The selected/current day bucket has a distinct charcoal border. |
| Bar aggregation | Sum/average user-selectable only when resolution is coarser than day. Averages exclude no-log days whose default is null. |
| Grid default display | No-log days with a default render like recorded values. |
| Analytics today marker | Not shown; only the selected day/bucket is highlighted. |
| Derived-metric settings | Stored in **`config_json`** (no migration); TODO: promote `default_value` at the next database migration. |
| Bar rendering | **Chart.js** dependency. |
| Analytics persistence | In-memory only; never touch `plot_views`. |
| Single-metric analysis | One habit or derived metric at a time. |
| Targets | Out of scope; separate planning step. |

## 4. Page behavior

### 4.1 Daily Tracker

For each habit, render a compact seven-calendar-day strip ending on the selected date.
No separate counter, preset, or toggle widget appears in the Daily Tracker; the strip is
the logging surface.

- Show weekday initials. Saturdays and Sundays are annotated by bold `Sa`/`Su` initials;
  do not add weekend cell shading.
- Do not show a today marker anywhere in the strip.
- Binary cells cycle `missing → done (1) → not done (0) → missing`; returning to
  missing soft-deletes the log row.
- Numeric cells open the shared numeric edit popup. Clicking a cell does not change the
  tracker's selected date.
- Do not shade the whole habit container based on whether the selected day has a value.
- With no log, render a dashed border. This marks unlogged days whether or not a
  statistical default supplies the displayed value:
  - `default_value = null` → crossed/muted "missing" cell.
  - `default_value` set → show the default value as if it were a recorded value, while
    the dashed border still indicates that no log exists.
- A recorded `0` is a real value and must never render as missing.
- Numeric habits may set optional `min`/`max` in `config_json`. When both are valid and
  `max > min`, use them only for background color scaling; do not clamp or reject input.
  The tint is transparent when the value is at or below `min`.
- Binary "done" cells use the habit's configured color as their fill. Use a black or
  white tick/cross glyph for contrast. If no habit color is configured, do not shade the
  cell.
- Keep all cell text black (or white where needed for contrast on a colored binary
  fill).
- Hide the move-up/move-down controls until the user activates **Edit order**.
- Derived metrics do not appear in the tracker strip.

Shared numeric edit popup:

- Shows habit, date, current value, and unit.
- Pre-fills with the recorded value; for an unlogged day, pre-fills with
  `default_picker_value` when configured. Do not show a separate explanatory note about
  the prefill.
- Hosts the numeric quick-adjust controls for the habit's widget type:
  - counter: the configured step `-step` / `+step` buttons;
  - preset accumulator: preset quick-add buttons labelled `EMOJI TEXT (+value)` plus
    the custom-delta add control.
  Adjustments modify the draft value and only Save persists them.
- Actions are icon-only: Save (upsert), Clear/Missing (soft-delete), and Cancel.
- Reused by History for numeric habit logs in this sprint; binary history editing may
  keep its current inline editor.

### 4.2 Manage Habits / Metrics

Add a derived-metric management section on the existing Manage Habits page; do not add a
new top-level tab.

Habit form additions:

- Optional numeric `min` and `max` fields, stored in `config_json`.
- Validate that both are present together and `max > min` before saving.

Derived-metric fields:

- `name`, `emoji`, `unit`, `is_good`, `formula`.
- `default_value`, `min_value`, `max_value`, `color` (stored in `config_json`; see
  section 5).
- Formula builder with token insertion for active habits and derived metrics, plus
  operator/parenthesis buttons. Store ID tokens in the formula; render chips with names.
- Show live parse status, inferred result type (`numeric` or `binary`), referenced
  metrics, and validation errors.
- CRUD uses soft deletes, consistent with habits.

### 4.3 Analytics

Add one Analytics tab. State is component/React memory only.

Controls:

- Metric selector: one active habit or derived metric.
- Anchor date picker; period selector `week | month | year`.
- View selector: `grid | bars` (bars only for numeric metrics).
- Bars only: resolution selector per period:
  - `week`: `day`
  - `month`: `week | day` (default `week`)
  - `year`: `month | week | day` (default `month`)
- Bars only: `fixed | rolling` at day resolution. When resolution is month or week,
  the window is fixed and the rolling control is hidden. At coarser resolutions,
  `sum | average`.
- Grids use fixed period layouts and have no resolution selector.

Grid rules:

- Binary metrics: calendar grid only.
- Numeric metrics: calendar grid or bars.
- Year grid: 12 month rows × 31 day columns. Invalid dates such as February 30 are
  visually distinct from missing data.
- Month grid: calendar weeks as rows × 7 weekday columns, Monday-first.
- Week grid: 1 row × 7 days.
- Weekend styling applies to every actual weekend cell.
- Highlight the selected day; do not add a separate today marker.
- Resolve defaults before rendering: a no-log day with a default renders exactly like a
  recorded value.
- Distinguish clearly: invalid date, no log with null default, recorded zero, and
  recorded non-zero.

Bar rules:

- Numeric only. Use Chart.js with a small reusable React wrapper.
- Fixed = buckets inside the containing calendar period, clipped at boundaries.
- Rolling = the same period-length window ending on the selected date. It is available
  only at day resolution; month and week resolutions always use fixed containing-period
  windows.
- Buckets:
  - year + month → 12 monthly buckets
  - year + week → calendar weeks intersecting/ending in the window
  - year + day → daily buckets
  - month + week → calendar weeks intersecting/ending in the window
  - month + day → daily buckets
  - week + day → 7 daily buckets
- Partial boundary buckets are included and clipped to the window.
- Aggregation (sum/average) is applied only to buckets coarser than one day. Hide the
  control for day resolution.
- Averages use only days that have a log or a non-null default. Days with no log and a
  null default are excluded from the denominator. Sums treat them as no contribution.
- At day resolution, render resolved day values: a no-log day with null default has no
  bar; a no-log day with a default renders like a recorded value; an explicitly logged
  zero remains a visible zero-height marker.
- Highlight the bucket containing the selected date.
- Weekend tint applies to day-resolution bars; aggregated buckets span multiple
  weekdays and therefore do not carry a single weekend tint.
- Use the selected habit or derived-metric color for every bar. Darken that color slightly
  for weekend bars. Use a thick charcoal border for the selected/current anchor bucket.
- Tooltips show bucket label, date range, value, and aggregation.

Analytics must not create, update, or delete `plot_views` rows. Selection, period,
bar resolution, view, mode, and aggregation are not persisted.

### 4.4 History

Reuse the numeric edit popup where suitable. Keep the existing delete confirmation.
Do not turn History or Analytics into new logging surfaces beyond the shared popup.

### 4.5 Settings & Backup

No page-scope change. Derived-metric definitions continue to sync and to be included in
JSON export/import.

## 5. Data storage and sync

### 5.1 DerivedMetric shape

Keep the `DerivedMetric` table schema unchanged. Store derived-metric statistical and
visual settings in `config_json` under a typed config:

```ts
interface DerivedMetricConfig {
  default_value?: number | null;
  min_value?: number | null;
  max_value?: number | null;
  color?: string | null;
}
```

`formula`, `is_good`, and the existing fields remain first-class as today. Sprint 03 adds
no Dexie or SQLite migration.

> **TODO (next database migration):** promote `derived_metrics.default_value` to a
> first-class column to match `habits.default_value`. Do this only when another required
> schema change already forces a migration; otherwise keep it in `config_json`.

### 5.2 Sync and backup

- No server schema or sync-column changes: `config_json` already syncs and is included in
  backups.
- Keep the backup payload at `version: 1`.
- Normalize missing config keys to `null`/undefined when reading older data.
- Add tests that derived-metric config survives sync and export/import round-trips.

## 6. Formula engine contract

### 6.1 Syntax

- Stable tokens: `{habit:<uuid>}` and `{metric:<uuid>}`.
- Numeric literals, including decimals and unary `+`/`-`.
- Operators, highest to lowest precedence:
  1. parentheses / tokens / literals
  2. unary `+`, `-`
  3. `*`, `/`
  4. `+`, `-`
  5. `<`, `<=`, `>`, `>=`, `==`, `!=`
  6. `&&`
  7. `||`
- No functions, casts, exponentiation, strings, or external access.

The UI renders tokens as `emoji name`; the stored formula always contains the stable ID
tokens, so renames never require rewriting formulas.

### 6.2 Types and validation

- Numeric nodes: literals, `+ - * /`, unary signs, numeric tokens.
- Binary nodes: comparisons and `&&`/`||`.
- Arithmetic requires numeric operands. Comparisons require compatible operands
  (numeric/numeric or binary/binary). Logical operators require binary operands.
- Numeric arithmetic inside a comparison is valid: `(a + b) > c` compares two numeric
  results and yields binary.
- Only using a binary result where a numeric operand is required (e.g. `(a > 1) + b`) or
  a numeric result where a binary operand is required (e.g. `a && 1`) is rejected.
- Infer the derived metric's result type from the root node; do not store it separately.
- Block saving on parse errors, unknown/deleted references, self-reference, dependency
  cycles, or type errors.
- If a referenced habit/metric is soft-deleted later, keep the definition but flag it as
  having an invalid reference; evaluation treats that operand as missing.
- Warn when deleting a habit/metric that active derived metrics reference.

### 6.3 Evaluation and missing values

For a given date:

- Habit operand: use the active log value; otherwise the habit's `default_value`;
  otherwise missing.
- Derived operand: use its resolved value; if raw evaluation is missing, use its
  `config_json.default_value`; otherwise missing.
- Division by zero → missing.
- Arithmetic/comparison with any missing operand → missing.
- Logical operators short-circuit where the result is already determined:
  `0 && missing → 0`, `1 || missing → 1`; otherwise missing propagates.
- A metric's final raw result, if missing, is replaced by its own
  `config_json.default_value` when configured. This resolved value is used both for
  display/aggregation and when the metric is an operand elsewhere.

## 7. Date and calendar rules

- Date keys remain `YYYY-MM-DD` and are interpreted in local time, matching the existing
  DatePicker noon-anchor approach.
- Week start is Monday; weekends are Saturday and Sunday.
- Period selection always uses the calendar period containing the selected date.
- Grids use fixed period layouts with no resolution selector; bar views use the
  resolution rules in section 4.3.
- Year, month, and week grids use the layouts described in section 4.3.
- Calendar utilities and bucket building must be pure and unit-tested across month/year
  boundaries and leap years.

## 8. Implementation increments

### Increment 1 — Derived-metric config foundation

Tasks:

1. Add typed `DerivedMetricConfig` parsing/serialization helpers.
2. Store `default_value`, `min_value`, `max_value`, and `color` in `config_json`.
3. Add the TODO for promoting `default_value` at the next database migration; do not add
   a Dexie or SQLite migration now.
4. Add config round-trip tests for sync and export/import.

Acceptance: derived-metric settings persist in the existing `config_json` with no schema
change; sync and backups preserve them.

### Increment 2 — Formula engine and derived-metric CRUD

Tasks:

1. Add a pure formula module: tokenizer, parser, AST, type inference, reference
   extraction, cycle detection, and evaluator.
2. Implement the missing/default/short-circuit rules from section 6.
3. Add derived-metric list/form to Manage Habits, including token insertion, live parse
   status, inferred type, and validation.
4. Implement create/edit/soft-delete and reference-delete warnings.
5. Add unit tests for precedence, types, missing/default handling, division by zero,
   cycles, and rename stability.

Acceptance: users can create valid metrics and are blocked from saving invalid ones;
formula semantics match this plan.

### Increment 3 — Daily Tracker seven-day strip and shared popup

Tasks:

1. Add pure local-date utilities: `addDays`, `startOfWeek`, weekday/weekend checks, and
   date formatting.
2. Build the shared numeric edit popup with icon-only Save/Clear/Cancel and the
   counter/preset quick-adjust controls.
3. Expose habit `min`/`max` in the form and persist them in `config_json`.
4. Replace the inline tracker widgets with the seven-day strip per habit, anchored to the
   selected date; hide reordering behind an **Edit order** toggle.
5. Implement binary cycling, numeric popup opening, dashed unlogged cells (with or
   without defaults), missing/default/zero display, habit-color binary ticks, and numeric
   color scaling that is transparent at/below `min`. Add no today marker, weekend
   shading, or whole-habit presence shading.
6. Add tests for cycling, popup upsert/clear, color scaling, and date-boundary behavior.

Acceptance: logging from the strip updates IndexedDB and sync normally; strips are
correct across month/year boundaries; a zero value (recorded or default) is distinct from
a null-default missing day; unlogged cells are dashed even when a default is displayed;
the tracker shows no inline widgets or presence shading; the popup carries the numeric
quick-adjust controls and icon-only actions.

### Increment 4 — Analytics grid views

Tasks:

1. Add the Analytics tab with in-memory metric, date, period, and view state.
2. Build pure period/calendar builders with Monday-first weeks.
3. Render binary and numeric grids for year/month/week, including invalid cells,
   weekends, selected day, and missing/zero distinction; defaults render like recorded
   values.
4. Evaluate derived metrics per date for display.
5. Ensure Analytics has no `plot_views` imports or writes.
6. Add unit tests for calendar grids, leap years, week boundaries, and
   default-as-recorded display.

Acceptance: one metric at a time; all three periods render correctly; grids expose no
resolution selector; Analytics performs no `plot_views` operations.

### Increment 5 — Analytics bar plot with Chart.js

Tasks:

1. Add `chart.js` and a reusable React canvas wrapper.
2. Build a pure bar-dataset builder covering fixed/rolling day resolution and fixed
   month/week resolutions for year/month/week periods, sum/average, and partial boundary buckets.
3. Render resolved day values: custom defaults as bars, null-default missing days as no
   bar, and logged zero as a visible zero marker.
4. Add selected-bucket highlighting, day-resolution weekend tint, labels, and tooltips.
5. Show controls only where applicable.
6. Add unit tests for bucket ranges, aggregation, average denominators excluding
   null-default missing days, and missing/zero/default handling.

Acceptance: every period/resolution/window combination produces correct buckets; rolling
is limited to day resolution, while coarse buckets use fixed windows. Day bars
render defaults like recorded values and show no bar only for null-default missing days.

### Increment 6 — History reuse, documentation and polish

Tasks:

1. Reuse the shared numeric popup in History.
2. Update README/user documentation for the strip, derived metrics, formula tokens,
   `config_json` settings, and Analytics.
3. Add keyboard/accessibility and empty/error states for the new views.
4. Run the full frontend and backend test suites and the manual checklist.

Acceptance: History editing uses the shared popup; documentation matches the implemented
behavior; all tests pass.

## 9. Testing strategy

- **Pure logic tests:** date utilities, formula parser/evaluator, cycle detection, calendar
  grids, bucket generation, aggregation (including average denominators), and
  missing/default/zero rules.
- **Database tests:** soft deletes, backup import/export, sync flags, and `config_json`
  round-trips.
- **Backend tests:** derived-metric config sync round-trip and backward-compatible
  payloads.
- **Manual checklist:** strip logging and cycling, popup save/clear and numeric quick
  adjustments, dashed unlogged cells (with and without defaults), derived-metric
  authoring and validation, grid layouts, bar modes/resolutions, default-as-recorded
  display, weekend initials and selected-day markers, icon-only popup actions, and
  confirmation that Analytics does not modify `plot_views`.

## 10. Out of scope

- Targets, target scaling, and completion rates.
- Multi-metric charts, dual axes, line/scatter charts, and saved plot views.
- Persisting Analytics selections or writing to `plot_views`.
- Arbitrary start/end date ranges.
- Formula functions, casts, exponentiation, strings, or boolean-to-number coercion.
- Logging derived metrics directly.
- First-class derived-metric columns, including `default_value`; the promotion is
  recorded as a future migration TODO but is not part of Sprint 03.
- Any database schema migration in Sprint 03.
