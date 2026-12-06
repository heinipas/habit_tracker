# Habit Tracker

A local-first habit tracking progressive web app (PWA) with optional self-hosted sync
is available at [heinipas.github.io/habit_tracker](https://heinipas.github.io/habit_tracker/).

> Install the PWA to use the app offline with your local database. Data stays on your
> device unless you configure sync. It is recommended to regularly export a JSON backup from Settings &
> Backup. See [how to install a PWA](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Installing).

## What it does

- Log binary and numeric habits in a date-based Daily Tracker with a shared editor,
  configurable counter steps, preset deltas, and direct value correction.
- Choose statistical defaults independently from numeric-editor picker defaults.
- Define derived metrics from habits and other metrics using stable ID references.
- Explore one habit or metric at a time in calendar grids and numeric bar charts.
- Review recent logs, export/import a JSON backup, and optionally sync to a self-hosted
  server.
- Example: use Glass and Bottle presets for Water, track Coffee separately, and sum
  both in a derived beverage metric with
  `{habit:<water-uuid>} + {habit:<coffee-uuid>}`. Use the formula editor's token
  selector to insert the actual IDs.

## Screenshots

Screenshots are optional for this first release. To add them with minimal effort, place
three anonymized captures in `docs/screenshots/` and embed them here:

1. `daily-tracker.png` — the seven-day tracker with a binary habit and numeric values.
2. `analytics.png` — an Analytics grid or numeric bar chart with useful variation.
3. `derived-metric-editor.png` — the formula editor showing inserted UUID references
   and a valid formula preview.

Keep the captures narrow and crop away browser/profile details. Add each using standard
Markdown image syntax, for example `![Daily Tracker](docs/screenshots/daily-tracker.png)`.

## User documentation

- [User guide](docs/user_guide.md) — daily logging, defaults, formulas, Analytics, backup,
  and sync.
- Demo backup: `example/demo-project.json` (import it from Settings & Backup once added).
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
