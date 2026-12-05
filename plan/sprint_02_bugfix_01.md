# Bugfix Plan: Sync Status, Server Version & Daily Tracker Layout

## 1. "Last sync: never" shown when offline after a recent sync

### Root Cause
- `SyncState.lastSyncAt` in `frontend/src/sync/store.ts` is stored only in memory and initialized to `null` on page load.
- While `setLastSyncedAt(data.server_time)` persists `habit_tracker.last_synced_at` in `localStorage` (`frontend/src/sync/settings.ts`), `store.ts` never reads it on startup.
- When the app is opened or reloaded without a server connection, `healthCheck()` and `performSync()` fail before `runSyncCycle()` can populate `state.lastSyncAt`, so `SyncStatusIndicator.tsx` renders `formatTime(null)` → `"never"`.

### Fix
- Update `frontend/src/sync/store.ts` to initialize `lastSyncAt` from `getLastSyncedAt() || null` (both at module initialization and inside `resetSyncState()`).
- Update `frontend/src/components/settings/SyncSettings.tsx` (`handleSave`) to sync `lastSyncAt` from `getLastSyncedAt() || null` when settings are saved (so changing the server URL clears the displayed timestamp immediately).
- Add a Vitest case in `frontend/src/test/syncClient.test.ts` verifying that `lastSyncAt` is preserved from `localStorage` when offline.

---

## 2. Server version displayed as "vlatest" instead of a version number

### Root Cause
- In `.github/workflows/publish-backend.yml`, `docker/metadata-action@v5` lists `type=raw,value=latest,enable={{is_default_branch}}` first under `tags:`. On `main` branch builds, `steps.meta.outputs.version` evaluates to `"latest"`.
- That value is passed via `build-args: APP_VERSION=${{ steps.meta.outputs.version }}` into `backend/Dockerfile`, setting `ENV APP_VERSION=latest`.
- `backend/app/config.py` reads `APP_VERSION` verbatim and `/api/v1/health` returns `"latest"`, which the frontend renders as `vlatest` in `SyncStatusIndicator.tsx` and `SyncSettings.tsx`.

### Fix
- Update `backend/app/config.py` so `Settings.from_env()` treats unset, empty, `"dev"`, or `"latest"` `APP_VERSION` values as unspecified and falls back to the installed package version via `importlib.metadata.version("habit-sync-server")` (defined in `backend/pyproject.toml` as `0.1.0`), falling back to `"dev"` if metadata is unavailable.
- Update `backend/Dockerfile` to default `ARG APP_VERSION=""` so container builds without an explicit release tag use the package version from `pyproject.toml`.
- Update `.github/workflows/publish-backend.yml` so `APP_VERSION` is only populated from `steps.meta.outputs.version` on `v*` tag builds (`startsWith(github.ref, 'refs/tags/v')`).
- Add a pytest case verifying version resolution in `backend/tests/test_auth.py`.

---

## 3. Daily Tracker DatePicker label and layout

### Root Cause
- `frontend/src/components/common/DatePicker.tsx` renders `<label htmlFor="tracker-date"><strong>Date: </strong></label>` alongside the `<input type="date" />` and the three navigation buttons in a single left-aligned flex row.

### Fix
- Remove the visible `Date:` label text from `frontend/src/components/common/DatePicker.tsx` (keeping `aria-label="Date"` on the `<input>` for accessibility).
- Stack the date input and the `← Prev Day` / `Today` / `Next Day →` button group onto two distinct rows, both horizontally centered.
