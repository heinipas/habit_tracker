# Demo Page Suggestions

Use a small, neutral set of habits with synthetic dates and values. The exported demo
backup belongs at `example/demo-project.json`. This set demonstrates missing-value
handling, statistical and picker defaults, numeric inputs, binary tracking, derived
metrics, and Analytics without implying health advice or using personal data.

| Habit | Type / unit | Statistical default | Picker default | What it demonstrates |
|---|---|---:|---:|---|
| Sleep | Numeric, hours | None (`null`) | 7.5 | Unlogged days stay missing in statistics; the editor starts at 7.5 |
| Coffee | Numeric counter, servings | `0` | None | Unlogged days count as zero; the editor has no preset starting value |
| Water | Preset accumulator, servings | `0` | None | Glass/Bottle quick-adds and custom deltas; unlogged days count as zero |
| Stretch break | Binary | `0` | Not applicable | Unlogged days default to not done; logged `1` shows done |

Set Water presets to **Glass** `+1` and **Bottle** `+2` servings. Coffee and Water use
the same unit so their sum is meaningful. Add a few explicitly logged Sleep values,
leave other dates unlogged, and log Stretch as done on selected dates. The remaining
unlogged Stretch dates will use the statistical default of `0`.

Add a derived metric called **Total beverages** with unit **servings**:

```text
{habit:<coffee-uuid>} + {habit:<water-uuid>}
```

Use the formula editor's token selector to insert each real ID. Vary Coffee and Water
values over several dates so the metric has useful variation in Analytics.

## Optional color and range examples

Give the numeric habits distinct colors and valid min/max ranges to demonstrate tracker
tinting and numeric-entry validation. For the derived metric, set a color and visual
min/max range to demonstrate Analytics grid tinting. Derived-metric ranges are visual
only; they do not limit formula results. Bars use the metric color rather than a range
scale.

## Low-effort screenshots for the README

Capture only these three views, using the synthetic data above:

1. Daily Tracker showing Sleep with both logged and missing days, defaulted Stretch,
   and numeric habit values.
2. Analytics displaying **Total beverages** in a grid or numeric bar chart.
3. Manage Habits with the derived metric formula preview visible.

Save them under `docs/screenshots/` as `daily-tracker.png`, `analytics.png`, and
`derived-metric-editor.png`, then embed them in the README's **Screenshots** section.
Avoid showing real dates, profile details, or personal data.
