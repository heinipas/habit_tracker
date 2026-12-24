# Habit Tracker

A local-first habit tracking progressive web app (PWA) with optional self-hosted sync
is available at [heinipas.github.io/habit_tracker](https://heinipas.github.io/habit_tracker/).

> Install the PWA to use the app offline with your local database. Data stays on your
> device unless you configure sync. It is recommended to regularly export a JSON backup from Settings &
> Backup. See [how to install a PWA](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Installing).

## What it does

- Track binary habits and numeric values by day. The Daily Tracker shows a week at a
  time and uses a shared editor for direct value entry, counter adjustments, and
  preset quick adds.
- Set a statistical default separately from the value shown when opening a numeric
  editor. Use `0` when an unlogged day should count as zero, or `null` when it should
  stay missing in charts and calculations.
- Create derived metrics from habits and other metrics. Formulas use stable IDs, so
  renaming a habit does not break references.
- Review one habit or metric at a time in Analytics. Calendar grids show daily results;
  numeric bar charts offer period, resolution, and aggregation settings.
- Keep data in the browser for offline use, export or import JSON backups, and
  optionally synchronize with a self-hosted server.

## Screenshots and example data

Import the [example backup](example/habit_tracker_example_data.json) from Settings &
Backup to try these screens with synthetic data from December 2026.

### Daily logging

The tracker presents each habit as a row across the week. Numeric habits support direct
correction and quick adjustments; binary habits can be marked done or not done. Missing
values are visibly distinct from logged zeros. In the example, Water has quick-add
presets for a glass, small bottle, and large bottle, plus a custom delta.

![Daily Tracker with numeric and binary habits](example/img/daily_tracker.png)

<img src="example/img/readme_water_input_crop.png" alt="Water input with quick-add presets and custom delta" width="440">

### Defaults and derived metrics

Each habit has a statistical default that controls how an unlogged day is treated.
Water defaults to `0`, so Total beverages is still valid when Water is missing. Sleep
defaults to `null`, so a missing Sleep value makes the dependent Healthy Day result
missing as well.

Healthy Day combines three checks: Total beverages is at least 2 L, Sleep is at least
7 h, and Stretching Break is done. Its weekly grid distinguishes true, false, and
missing results; Tuesday is missing because Sleep was not logged.

![Healthy Day weekly Analytics grid](example/img/readme_healthy_day_crop.png)

### Analytics

Use grid views to compare daily results over a week, month, or year. Numeric habits and
numeric derived metrics can also be shown as bars. Choose day or week resolution and
average or sum aggregation; missing values with a `null` default are excluded from the
aggregate. The example Sleep chart shows a monthly period with weekly averages.

![Sleep monthly bar chart with weekly averages](example/img/sleep_bar_plot.png)

### Manage habits and formulas

Manage Habits lists each habit's type, unit, statistical default, and input widget.
Derived metric formulas can reference habits and other metrics, and the editor presents
those references by name while storing stable IDs. See the
[example walkthrough](docs/demo_habits.md) for the formula details and additional input
screenshots.

![Habits and derived metrics](example/img/manage_habits.png)

## User documentation

- [User guide](docs/user_guide.md) — daily logging, defaults, formulas, Analytics, backup,
  and sync.
- [Example backup](example/habit_tracker_example_data.json) — import it from Settings & Backup.
- [Self-hosting the sync server](docs/self_hosting.md)
- [Networking and HTTPS](docs/networking.md)

## Planned features

Targets, saved plot views, and a dashboard are not implemented yet. The future direction
is to let people define useful targets and save/reopen Analytics configurations, but
the behavior and scope still need design. See the
[preliminary requirements](plan/requirements/future.md) before treating these as coding
requirements.

The [requirements reference](plan/requirements.md) is the maintained source for shipped
behavior and explicitly preliminary product ideas. The [developer toolchain guide](docs/dev_toolchain.md)
covers local setup, tests, and builds.
