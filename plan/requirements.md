# Requirements and Product Reference

This page is the index to the maintained requirements. Each page separates current
behavior from features that are explicitly not implemented. Treat code and tests as the
final authority when behavior changes, and update the relevant requirement page with
them.

## Current requirements

- [Project goals and architecture](requirements/project.md) — original setup goals,
  current architecture, deployment strategy, and roadmap status.
- [Habits, tracker, and numeric input](requirements/tracker.md) — defaults, binary
  states, counter and preset-accumulator editing, history.
- [Derived metrics and formula language](requirements/derived_metrics.md) — stable
  references, syntax, validation, evaluation, missing values.
- [Analytics](requirements/analytics.md) — grid layouts, bar controls, exact
  period/resolution/window availability, aggregation, display behavior.
- [Persistence, backups, and synchronization](requirements/storage_and_sync.md) — local
  data, import/export, sync protocol and backend.
- [Preliminary and deferred features](requirements/future.md) — targets, saved plots,
  dashboards, and other explicit non-goals.

## Project-wide invariants

- The frontend is local-first: IndexedDB is the working store. Sync is optional.
- Synced records use client-generated IDs, `updated_at` timestamps, and soft-delete
  tombstones. The local-only `synced` flag records whether a row needs pushing.
- Date keys use `YYYY-MM-DD`. Calendar weeks begin Monday; Saturday and Sunday are
  weekends.
- Habit statistical defaults, numeric-editor picker defaults, and derived-metric
  defaults have distinct meanings; see the tracker and formula requirements.
- Analytics state is temporary. It does not read or write `plot_views`.
- Targets, saved plot views, and a dashboard are not implemented. Their requirements
  remain preliminary and must not be inferred from older proposals.

## Verification map

Run the relevant checks from the owning directory:

| Area | Tests |
|---|---|
| Daily tracker, binary state, defaults, editor helpers | `frontend/src/test/trackerStrip.test.ts`, `frontend/src/test/db.test.ts` |
| Accumulator operations and counter-step data | `frontend/src/test/accumulator.test.ts` |
| Formula parsing, typing, evaluation, and dependencies | `frontend/src/test/formula.test.ts`, `frontend/src/test/derivedMetrics.test.ts` |
| Analytics values, grids, and bar buckets | `frontend/src/test/analytics.test.ts`, `frontend/src/test/calendar.test.ts`, `frontend/src/test/analyticsBars.test.ts` |
| Backup import/export | `frontend/src/test/backup.test.ts` |
| Sync behavior | `frontend/src/test/syncClient.test.ts`, `frontend/src/test/unsynced.test.ts`, backend tests under `backend/tests/` |

Frontend: `cd frontend && npm test && npm run build`. Backend: `cd backend && pytest`.
