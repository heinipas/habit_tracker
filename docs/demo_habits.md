# Example Backup Walkthrough

Import [`habit_tracker_example_data.json`](../example/habit_tracker_example_data.json)
from **Settings & Backup** to load the synthetic data shown here. It covers Dec 7–16,
2026, and includes four habits and two derived metrics.

## Habits and defaults

| Habit | Type and unit | Statistical default | Editor and range details |
|---|---|---:|---|
| Sleep | Numeric, h | `null` | Counter step `0.5`, picker starts at `7`, range `5`–`9` |
| Water | Numeric, L | `0` | Glass `+0.25 L`, Small Bottle `+0.5 L`, Large Bottle `+1 L`; range `1`–`3` |
| Coffee | Numeric | `0` | Counter step `1`, picker starts at `1`, range `0`–`5` |
| Stretching Break | Binary | `0` | Toggle |

The statistical default and editor picker value have different jobs. For example,
Sleep's editor starts at 7, but an unlogged day stays missing in statistics because its
statistical default is `null`. Water's missing logs are treated as zero in calculations.
In the Daily Tracker screenshot, Wednesday Water is visibly unlogged, yet Total
beverages has a valid value of `0.2 L`: missing Water contributes `0`, and the two
Coffee servings contribute `0.2 L`.

![Daily Tracker showing numeric values and missing logs](../example/img/daily_tracker.png)

Sleep's numeric editor has a picker starting value of 7 and quick adjustments of
`-0.5` and `+0.5`. Water's preset accumulator offers quick adds for a glass, small
bottle, or large bottle, along with a custom delta and direct value editing.

![Sleep numeric input](../example/img/sleep_input.png)

![Water preset accumulator input](../example/img/water_input.png)

## Derived metrics

**Total beverages** combines Water and Coffee, converting each Coffee serving to
`0.1 L`:

```text
{habit:299a07a9-e539-4af6-9969-661662a09b42} + 0.1 * {habit:1cfadfea-4e35-4579-9e2b-98d9a01b7b84}
```

The formula uses stable IDs, so renaming either habit does not break it. Its statistical
default is `0`; its visual range is `1`–`3 L`.

**Healthy Day** is true only when Total beverages is at least `2 L`, Sleep is at least
`7 h`, and Stretching Break is done:

```text
({metric:5adc90ae-7b40-44ba-aff1-be19c146b2cd} >= 2) && ({habit:7381c7de-87ce-460a-8bfd-4a4829de1f22} >= 7) && {habit:d5664221-5999-4785-ab7b-9a20e37c19a8}
```

Its default is `null`. On Tuesday, Sleep is unlogged and defaults to `null`, so Healthy
Day is invalid even though its other inputs can be evaluated. In the grid, a dashed
cell means missing; a cross means the metric evaluated as false.

![Total beverages weekly Analytics grid](../example/img/beverages_analytics.png)

![Healthy Day weekly Analytics grid](../example/img/healty_days_analytics.png)

## Numeric bar chart settings

The Sleep screenshot shows a monthly period, weekly resolution, and Average aggregation.
Only weeks with valid Sleep values have bars; unlogged days are excluded because Sleep's
default is `null`. Switch resolution to Day to see individual daily values, or change
the aggregation to Sum. Numeric habits and numeric derived metrics support bar plots;
the selected metric's color is used for the bars. The chart also outlines the selected
day or bucket.

![Sleep monthly bars with weekly average](../example/img/sleep_bar_plot.png)

## Manage Habits view

The management screenshot shows each habit's type, unit, statistical default, and
widget, followed by the formulas and defaults for both derived metrics.

![Manage Habits and derived metric formulas](../example/img/manage_habits.png)
