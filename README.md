# habit_tracker

A local-first habit tracking PWA with optional self-hosted synchronization.

## Features

- Track binary, numeric, counter, and preset accumulator habits.
- Edit one day at a time from the Daily Tracker's Monday-first seven-day strip.
- Review and correct recent entries in History using the same numeric log editor as the tracker.
- Build derived metrics from habits and other derived metrics.
- Inspect habits and metrics in week, month, and year Analytics grids or numeric bar charts.
- Export and import the local database, or sync it with the optional backend.

## Daily Tracker

Each active habit is displayed on a seven-day strip anchored to the selected date.
Logging states are:

- **Binary habits** cycle `missing -> done -> not done -> missing`.
- **Numeric habits** open the shared numeric editor.
- **Counters** offer `-step` and `+step` quick adjustments.
- **Preset accumulators** offer configured presets and a custom delta.

The numeric editor supports Save, Clear, Cancel, Escape-to-cancel, configured minimum
and maximum values, and validation feedback. Missing cells use a dashed border. A
recorded zero remains distinct from a missing or defaulted value.

## Derived metrics

Create derived metrics under **Manage Habits**. A formula can reference active habits
and other derived metrics:

- `H:<id>` or `H:"habit name"` for a habit value.
- `M:<id>` or `M:"metric name"` for another derived metric.
- Operators: `+`, `-`, `*`, `/`, and parentheses.

Example: `H:"Weight" / H:"Steps"` (references and formula syntax are documented in the
habit form). Derived metrics reject invalid formulas and circular references. Missing
and default-value behavior is resolved per date.

The derived-metric `config_json` supports:

- `default_value`: value used for unlogged dates in aggregation and Analytics.
- `min_value` / `max_value`: supported metric bounds.
- `color`: metric or habit display color.
- `step`: counter quick-adjust step.
- `presets`: preset accumulator labels, emojis, and deltas.
- `default_picker_value`: prefilled numeric value or preset custom delta.

For numeric Analytics scales, habit `config_json` also supports `min` and `max`. Values
at or below `min` are transparent; values above `min` are tinted up to `max`.

## Analytics

Analytics selects one habit or derived metric at a time. Week, month, and year periods
can be shown as grids or, for numeric metrics, bar charts.

- Grid cells distinguish logged values, fixed/custom defaults, missing values, and
  invalid calendar positions.
- Bar resolutions cover day, week, and month windows.
- Fixed and rolling day windows are available where applicable.
- Coarse buckets use sum or average aggregation.
- Analytics state is temporary and is not persisted as a plot view.

## History

History lists the 100 most recent active log rows. Edit opens the shared numeric popup
for the habit and date. Clear removes the log for that date. Deleted habits retain their
past log rows for history and sync purposes.

## Backup and sync

The Settings & Backup tab exports and imports a versioned JSON backup. Replace mode
replaces local data; merge mode uses last-write-wins timestamps. Optional sync sends
unsynced habit, log, derived-metric, and plot data to the configured backend.

## Development

Frontend:

```bash
cd frontend
npm install
npm test
npm run build
npm run dev
```

Backend:

```bash
cd backend
pytest
```
