# Habit and Tracker Requirements

## Habit definitions

Implemented habit fields include a name, optional emoji and unit, positive/negative
classification, data type, widget type, statistical default, and widget configuration.
Data types are binary and numeric (`float`). Binary habits use the toggle type; numeric
habits use either counter or preset accumulator.

Numeric habit configuration may include:

- `step`: positive counter adjustment, defaulting to `1`.
- `presets`: ordered button definitions with label, optional emoji, and signed numeric
  delta.
- `default_picker_value`: optional numeric-editor prefill.
- `min` and `max`: optional pair for numeric tracker-strip and Analytics grid color
  scaling; they do not constrain saved values. Both must be set, and `max` must be
  greater than `min`.
- `color`: optional habit color used for the habit outline and value tinting.

Habits can be reordered in the Daily Tracker with **Edit order**. Soft-deleted habits
are removed from active tracker and Analytics selection, while their log data remains
available for sync/history purposes.

## Statistical default versus picker default

These settings are intentionally independent:

| Setting | Stored as | Effect |
|---|---|---|
| Statistical default | `habit.default_value` | Used for a date with no active log in the tracker strip and Analytics. `null` means missing; a number is treated like that day's value. Binary defaults are limited to `null`, `0`, or `1`. |
| Picker default | `habit.config_json.default_picker_value` | Prefills the numeric editor on a date with no active log. It does not change Analytics or the strip's statistics. Binary toggles do not use it. |

A recorded value always wins, including a recorded `0`. If a default of `0` is used,
an unlogged strip cell displays zero but keeps a dashed border because there is no log.
In Analytics, a defaulted value is displayed the same as a recorded value.

The numeric editor does not use `default_value` to prefill the editable value. With no
log and no picker default, its value field starts blank; step adjustments and preset
deltas use zero as their starting base. With a picker default, the value field starts
at that number. This lets users choose statistical treatment separately from what they
see prefilled while logging.

## Daily Tracker

- The selected date initially is today. The date picker can select another date.
- Each active habit shows a seven-day strip ending on the selected date, with weekday
  initials. Saturday and Sunday initials are bold; no separate today marker is shown.
- Unlogged cells have dashed borders, including cells whose displayed value comes from
  a statistical default. Logged cells have solid borders.
- The selected day has a dark outline. Habit color fills binary done cells; numeric
  values can use the configured color scale.
- Selecting **Edit order** reveals move-up/down controls; they are otherwise hidden.

### Binary interaction

Clicking a binary strip cell cycles:

1. Missing → done (`1`)
2. Done → not done (`0`)
3. Not done → missing

The final transition creates a soft-deleted log row for sync rather than erasing its
history. The editor used from History offers explicit Done/Not done status selection.

### Numeric editor

Clicking a numeric strip cell opens the shared modal editor for that habit and date.
The same editor is used by History.

- Opening the editor does not automatically focus an input. Numeric fields wait for an
  explicit tap so quick-adjust and preset buttons can be used without opening the
  mobile keyboard.
- The value can be entered directly for correction. Decimal values are accepted.
- A `counter` habit exposes `-step` and `+step` controls. They modify the editor draft;
  **Save** persists it.
- A `preset_accumulator` exposes one quick-add button per configured preset and a
  custom-delta field with **Add**. These change the editor draft; **Save** persists the
  total. A negative custom delta can correct a mistaken addition.
- Without a picker default, a new unlogged numeric value starts blank. Pressing a
  counter adjustment or adding a preset/custom delta starts from zero. A configured
  picker default prefills the value field. For a preset accumulator it also prefills
  the custom-delta field.
- On a recorded date, the logged total populates the value field; picker defaults do
  not override it. The preset custom-delta field retains its configured prefill.
- **Save** validates finite numeric input before writing. Configured `min`/`max` bounds
  are visual-only and do not reject or clamp logged values.
- **Clear / mark missing** removes the active value by soft-deleting the log; a
  statistical default, if configured, will be visible again in the strip and Analytics.
- **Cancel**, Escape, or clicking the backdrop closes without saving.

### Numeric color scale

For numeric habits, `min` and `max` are optional but must be configured together with
`max > min`. They are visual-only and do not reject or clamp logged values. In the
tracker strip, values at or below `min` are transparent; values between the bounds
receive increasing tint up to `max`; values above `max` use the maximum tint. If no
color is specified, the default scale color is used.

The habit color also colors the habit fieldset outline. For binary habits, done cells
are filled with this color and use a contrasting tick; numeric coloring requires a
valid min/max pair.

## History

History lists the 100 most recent active log rows, ordered by date with the newest dates
first. Existing rows can be edited using the shared editor or deleted after
confirmation. Deleted log rows are tombstones; deleted-habit entries are visible but
cannot be edited when the corresponding habit record is unavailable.

## Test evidence and scope

`trackerStrip.test.ts` covers state display, default/picker resolution, binary cycle,
log upsert/clear, and color-scale helpers. `accumulator.test.ts` covers preset
accumulation and the underlying step/delta operations. The modal's complete control
rendering and keyboard/backdrop behavior are implemented in
`frontend/src/components/common/NumericEditPopup.tsx`; the current tests do not mount
that component as a UI test.
