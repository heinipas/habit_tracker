# Analytics Requirements

Analytics explores one active habit or derived metric at a time. Its selected metric,
date, period, view, and bar settings are remembered in browser `localStorage`, not the
application database; Analytics does not read or write `plot_views`. There is no
arbitrary start/end date range, multi-metric chart, or saved-view workflow.

## Selection and default control state

- The selector lists active habits alphabetically, followed by active derived metrics
  alphabetically. Without a remembered selection, the first available option is
  selected initially.
- Without a remembered configuration, the selected date starts at today. Changing the
  date recalculates the period/window; clicking a valid grid cell changes the selected
  date.
- Without a remembered configuration, initial period is **Month**, initial view is
  **Grid**, and initial bar settings are **Week** resolution, **Fixed** window, and
  **Average** aggregation.
- Changing period selects that period's default bar resolution: Week → Day,
  Month → Week, Year → Month.
- A derived metric's result type is inferred from its formula. Binary metrics use the
  grid; the Bars button is disabled for them and an active bars view falls back to grid.

## Control availability matrix

The controls below apply only when **Bars** is selected, except for period and view.
Grid layout is determined by the period and has no resolution, window, or aggregation
controls.

| Period | Grid | Bar resolutions | Window control | Aggregation control |
|---|---|---|---|---|
| Week | Always available | Day only | Fixed / Rolling | Hidden |
| Month | Always available | Week / Day | Shown only for Day | Sum / Average for Week; hidden for Day |
| Year | Always available | Month / Week / Day | Shown only for Day | Sum / Average for Month or Week; hidden for Day |

Binary metrics cannot use bars, so bar-specific controls are unavailable. For coarser
than day resolution, the window is always fixed to the containing calendar period;
there is no rolling coarse-bucket setting.

## Calendar grids

Grids show the fixed calendar period containing the selected date:

- **Week:** one Monday-to-Sunday row.
- **Month:** five or six Monday-first calendar-week rows. Adjacent-month padding
  positions are blank and not selectable.
- **Year:** twelve month rows by 31 day columns. Impossible dates (such as February 30)
  are blank and visibly distinct from missing data.

Valid in-period dates are selectable by click or keyboard. The selected date has a dark
outline; there is no separate today marker. Saturday/Sunday cells have darker borders.
Missing values have dashed borders; numeric zero is shown as `0`, binary zero as a
cross, binary one as a tick. No-log days with a non-null statistical default display
exactly like recorded values. Numeric grid labels use the stricter of at most three
significant digits and two decimal places, with integers kept exact.

## Bar windows and buckets

`Fixed` means the calendar period containing the selected date:

- Week: Monday through Sunday.
- Month: first through last day of the selected month.
- Year: January 1 through December 31.

`Rolling` is only offered for day resolution. It ends on the selected date and spans
the length of its selected period:

- Week: 7 days.
- Month: number of days in the selected month.
- Year: 365 or 366 days according to whether the selected year is a leap year.

The rolling window can cross a calendar boundary. When resolution is coarser than day,
the window is fixed regardless of the stored day-window choice.

Bucket layouts:

- Week + Day: 7 daily buckets.
- Month + Day: each day in the fixed or rolling month-length window.
- Month + Week: Monday-first calendar weeks intersecting the selected month; first and
  last buckets are clipped to the month.
- Year + Day: each day in the fixed or rolling year-length window.
- Year + Week: calendar weeks intersecting the selected year; boundary buckets are
  clipped to the year.
- Year + Month: 12 calendar months.

The selected day or the bucket containing it is highlighted. Day-resolution weekend
bars use a darker tint. Coarse buckets do not receive a weekend tint because they
contain multiple weekdays. Bars use the selected habit/metric color, or the default
blue when no color is configured. Tooltips show the bucket label, date range, value,
unit, and aggregation when applicable. Numeric tooltip values use up to four
significant digits.

## Aggregation and missing values

Day-resolution bars show the resolved value for each date and have no aggregation
setting. A null-default missing day has no bar; a defaulted day is shown like a
recorded value; an explicitly logged zero remains distinguishable as a zero-height
bar marker.

Week/month buckets support **Sum** and **Average**:

- A `null` day contributes nothing to a sum. A bucket with no non-null values remains
  missing rather than becoming zero.
- Average denominators include only days whose resolved value is non-null. A non-null
  statistical default counts as a value, and recorded zero counts as a value.
- Default resolution happens before aggregation, including defaults propagated through
  derived-metric evaluation.

## Color and limits

Numeric habit cells use `config_json.min` / `max`; numeric derived-metric cells use
`config_json.min_value` / `max_value`. Both require finite bounds with `max > min`.
At/below minimum the cell is transparent; above minimum its tint increases up to the
maximum. These bounds are visual-only: they do not reject or clamp habit logs or
derived-metric results.

Habit colors are configured in habit `config_json.color`; they color the tracker
fieldset outline and binary done cells, as well as binary Analytics cells and bars.
For numeric Analytics grids, the habit color supplies the tint when both `min` and
`max` are configured. Derived-metric colors use
`derived_metrics.config_json.color`; binary done cells use the color with contrasting
glyph text, and numeric cells require the `min_value` / `max_value` scale pair. When a
scale pair has no color, the default blue scale color is used.

Bars use a single selected metric color for all values (configured color or default
blue). They do not use min/max scaling. Day-resolution weekend bars are darkened;
coarse buckets have no weekend tint.

## Out of scope

Targets, completion rates, target scaling, saved plot views, dashboard layout,
multi-metric charts, dual axes, line/scatter charts, and arbitrary date ranges are not
implemented. Their status and open design choices are in
[Preliminary and deferred features](future.md).

## Tests

- `analytics.test.ts`: selection parsing, resolved defaults, zero/missing distinction,
  derived values, display formatting, and metric color scales.
- `calendar.test.ts`: Monday-first grid structure, padding, leap years, weekend and
  selected-date flags.
- `analyticsBars.test.ts`: fixed/rolling windows, resolutions, clipped buckets,
  sum/average, missing days, and zero handling.
- `Analytics.tsx` provides the period-dependent control logic. The current suite tests
  calendar and bucket helpers but does not render-test the full control-availability UI.
