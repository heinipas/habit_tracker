# User Guide

## Daily Tracker

The Daily Tracker shows active habits as seven-day strips ending on the selected date.
Use the date picker to move the selected day. Click a binary cell to cycle through
missing, done, and not done. Click a numeric cell to open its editor.

A dashed cell means no log was recorded. A recorded `0` is still a real value. Habit
order can be changed with **Edit order**. Weekend initials are bold, and the selected
day has a dark outline.

### Numeric input

The editor always allows direct entry/correction. Depending on the habit's configured
widget, it also shows:

- **Counter:** `-step` and `+step` buttons. The configured step defaults to `1`.
- **Preset accumulator:** a quick-add button for each preset and a custom delta field.
  Additions modify the editable total; use **Save** to persist it. A negative custom
  delta can correct the total.

Save validates the numeric value. Configured min/max values affect color scaling only.
The **∅** button clears the entry and marks the date missing; it does not record zero.
Cancel, Escape, or clicking outside leaves the stored value unchanged.

## Statistical defaults and input defaults

These settings do different jobs:

- **Statistical default** (`default_value`): fills an unlogged day in the tracker strip
  and Analytics. Leave it empty to keep that day missing, or set a number (including
  `0`) to use that value on unlogged days.
- **Picker value** (`default_picker_value`): pre-fills the numeric editor for an
  unlogged day. It does not fill missing days in Analytics. A saved log takes priority.

An unset picker default leaves the editor's value blank on a new day; counter and
preset adjustments start from zero. For a preset accumulator, the picker value prefills
both the editable total and the custom-delta field. The statistical default does not
prefill the editor.

Binary statistical defaults can be empty, `0`, or `1`; binary toggles do not use a
picker default.

## Manage habits and derived metrics

Create and edit habits under **Manage Habits**. Set a name, optional unit and emoji,
choose binary or numeric data, and optionally set a statistical default or color.
For numeric habits, choose a counter or preset accumulator:

- A counter has a configurable `step` (default `1`) used by its quick-adjust buttons.
- A preset accumulator has editable quick-add buttons. Each has a label, optional
  emoji, and signed delta; its **Add** field accepts a custom delta.

Both use the numeric editor's directly editable total. Quick adjustments are drafts
until saved. Configure each preset's delta in the unit used by that habit.

### Color and min/max

An optional habit color outlines its tracker fieldset and colors done binary cells. In
Analytics, it colors binary cells and bars; for numeric grids it supplies the tint scale.
For numeric habits, configure both **Min** and **Max**, with Max greater than Min, to
enable numeric tint scaling in the tracker and Analytics grid. These bounds are visual
only; they do not reject or clamp values. At/below Min a cell is transparent; tint
increases toward Max and stays at the maximum beyond it. If no color is selected, the
scale uses its default blue.

Derived metrics have optional `color`, `min_value`, and `max_value` settings. They
affect Analytics only: binary cells and bars use the configured color; numeric grid
cells use a tint scale only when both visual bounds are valid. Derived-metric bounds
do not reject or clamp formula results, and bars use a solid metric color rather than
the min/max scale.

Derived metrics are calculated per date and cannot be logged directly. In the formula
editor, choose a habit or existing metric and insert its token. References use stable
IDs, not display names:

- `{habit:<uuid>}` references a habit.
- `{metric:<uuid>}` references another derived metric.

For example, a beverage total from two numeric habits is
`{habit:<coffee-uuid>} + {habit:<water-uuid>}`. Replace the illustrative IDs with the
actual tokens inserted by the editor.

### Formula operators and grouping

Formulas support numeric literals, unary `+` and `-`, and these binary operators:

| Kind | Operators | Meaning |
|---|---|---|
| Arithmetic | `*`, `/`, `+`, `-` | Numeric calculations; multiplication/division take precedence over addition/subtraction |
| Comparison | `<`, `<=`, `>`, `>=`, `==`, `!=` | Compare two values of the same type; returns binary `1` (true) or `0` (false) |
| Logical AND | `&&` | True (`1`) only when both binary operands are true |
| Logical OR | `||` | True (`1`) when either binary operand is true |

Use parentheses `( … )` to group expressions or change the usual precedence. From
highest to lowest, precedence is parentheses/unary signs, `*` and `/`, `+` and `-`,
comparisons, `&&`, then `||`. Arithmetic accepts numeric and binary operands. Binary
values participate as `1` (true/done) or `0` (false/not done), and arithmetic produces
a numeric result. Comparisons accept two numeric values or two binary values. Logical
operators require binary operands.

For numeric references `a`, `b`, and `c`, `(a + b) > c` is valid and returns a binary
result. `(a > b) + c` is also valid: the comparison contributes `1` or `0` to the
numeric sum. You can sum binary habits with numeric values, for example:

```text
{habit:<binary-1-uuid>} + {habit:<binary-2-uuid>} + {habit:<binary-3-uuid>} + {habit:<numeric-uuid>}
```

In an actual formula, replace these illustrative IDs with reference tokens inserted by
the formula editor.

You can combine arithmetic and binary logic by turning the numeric calculation into a
comparison, then combining its binary result with another binary expression. For
example:

```text
(({habit:<water-uuid>} + {habit:<coffee-uuid>}) >= 5)
  && ({habit:<stretch-uuid>} == {habit:<exercise-uuid>})
```

Here, the beverage sum and threshold comparison produce a binary result, as does the
comparison between the two binary habits; `&&` combines those results. The live preview
reports the inferred result type and validation errors.

Missing inputs remain missing unless the referenced habit/metric or the final derived
metric has a statistical default. Deleted, unknown, circular, or type-incompatible
references are invalid. Logical operators can resolve some missing cases:
`0 && missing` is `0`, and `1 || missing` is `1`; otherwise a missing operand normally
makes the result missing.

## Analytics

Choose an active habit or derived metric, then select a period and view. Full
control availability, calendar layouts, fixed/rolling windows, clipped buckets,
aggregation, and default/missing behavior are documented in the
[Analytics requirements](../plan/requirements/analytics.md).

Analytics settings are temporary and are not saved as plot views. Binary metrics use
the grid, not numeric bars.

## History

History lists the 100 most recent active log rows. **Edit** opens the same editor used
by the tracker (including binary status selection or numeric counter/preset controls).
**Delete** asks for confirmation, then removes the entry from active history. It has the
same effect as **Clear / mark missing** in the editor: both soft-delete the log row,
retaining it for sync. Entries for soft-deleted habits remain identifiable and editable
while their habit record is available; if that record is unavailable, the entry is
labeled **(Deleted Habit)** and cannot be edited.

## Backup and synchronization

### JSON backup and import modes

In **Settings & Backup**, choose **Download JSON Backup** to export the local habits,
logs, derived metrics, and plot views to a versioned JSON file.

- **Merge** combines the backup with the current local data. Records are matched by ID:
  missing records are added, and for matching IDs the backup version replaces the local
  one only when its `updated_at` timestamp is newer. Equal timestamps keep the local
  record. Local records not present in the backup remain. Imported records are queued
  for sync.
- **Replace** clears all four local collections, then loads the backup. Use this when
  you intend the backup to replace the data on this device. Imported records are queued
  for sync.

Export a backup before replacing data or using force-sync actions.

The neutral demo project backup will be available at
`../example/demo-project.json`. Import it from **Settings & Backup** to load the
demonstration habits and sample history once that file is added to the repository.

Sync is optional. Configure a sync server URL and API key in Settings to synchronize
between devices. For setup, backup, HTTPS, and recovery instructions see
[self-hosting](./self_hosting.md) and [networking](./networking.md).

### Force Pull and Force Push

These actions are in **Settings → Sync Server → Advanced Resync** and require a
configured server and confirmation.

- **Force Pull from Server** requests the full server state without pushing local rows
  first. Newer server records replace older local records. Local records that are newer
  than the server, or do not exist on the server, are kept and remain queued to sync;
  this action does not wipe the local database.
- **Force Push to Server** queues every local row for a normal sync, including
  tombstones. It can replace older server records, but last-write-wins still applies:
  newer server records are not overwritten and may be pulled to this device.

## Not yet available

Targets, saved plot views, and a dashboard are preliminary future features. See the
[requirements index](../plan/requirements.md) for current implementation status.
