# Persistence, Backup, and Synchronization Requirements

## Local database

The browser's IndexedDB database (Dexie) is the primary store. UI changes persist
locally without requiring a configured server. The local schema has four collections:
`habits`, `habit_logs`, `derived_metrics`, and `plot_views`.

Records use client-generated string IDs, `updated_at` millisecond timestamps, and
`deleted` tombstones. Active UI queries generally filter `deleted === 0`. Habit logs
identify a habit/date pair and retain soft-deleted rows so deletes can synchronize.
The local-only `synced` flag is `0` for rows needing upload and `1` for rows considered
synchronized. The Dexie schema is currently version 1. `habit_logs` has an indexed
habit/date pair; the backend enforces one row per `(habit_id, date)`.

The current Dexie indexes are:

```text
habits: id, name, widget_type, updated_at, deleted, synced
habit_logs: id, habit_id, date, [habit_id+date], updated_at, deleted, synced
derived_metrics: id, name, updated_at, deleted, synced
plot_views: id, sort_order, updated_at, deleted, synced
```

Keep local-only sync state out of the server schema. Changes to indexes or synced
fields must be coordinated with the database and sync requirements.

## JSON backup

The version-1 JSON backup contains:

```json
{
  "version": 1,
  "exported_at": 0,
  "habits": [],
  "habit_logs": [],
  "derived_metrics": [],
  "plot_views": []
}
```

Replace import clears/replaces local collections with the backup. Merge import upserts
records only when the incoming record's `updated_at` is strictly newer; equal timestamps
keep the existing local record, matching sync's tie behavior. A restore makes imported
records eligible for sync. Plot views are carried for forward compatibility even though
no plot-view editor exists.

## Optional sync service

The self-hosted backend is FastAPI with SQLite. It exposes an open health endpoint and
an authenticated `POST /api/v1/sync` endpoint using a bearer API key. CORS must permit
the frontend's origin for browser-based sync.

The health endpoint is open and returns `status`, `server_time`, and `version`; it
contains no user records. The sync request contains `last_synced_at` and arrays of
unsynced `habits`, `habit_logs`, `derived_metrics`, and `plot_views`. The response
contains `server_time` and changed rows from those four collections. The server
processes one request in a SQLite transaction. Its upsert only replaces an existing
row when the incoming `updated_at` is strictly newer, and pulls rows strictly newer
than the request cursor. Tombstones are returned just like active records.

The client applies an incoming row only if it is newer than its local row. A pushed row
is marked synced only if it was not edited while the request was in flight. Sync
requests have a 15-second timeout and concurrent calls coalesce into one in-flight
request.

Sync server URL, API key, and the last-pulled cursor are stored in browser
`localStorage` (with an in-memory fallback if storage is unavailable). A URL change
resets the cursor so the next sync pulls from the new server. An empty URL disables
sync.

The client supports:

- Initial sync on app start, sync when the document becomes visible and on `online`,
  debounced sync (about two seconds) after writes to any synced table, and a 30-second
  health check while configured. A successful health check also requests sync. There
  is also a manual **Sync Now** action.
- Manual sync, force pull, and force push from Settings.
- A status indicator and unsynced-count summary.

The status indicator distinguishes unconfigured, connected, syncing, unreachable, and
server-error states. Network/timeout failures display disconnected; HTTP/auth failures
display an error. On failure, local rows remain available and unsynced for retry.

**Force Pull** sends an empty push with cursor zero, then merges all returned server
rows by timestamp. It does not erase local rows absent from the server; newer or
unknown local rows remain queued for upload. **Force Push** marks every local row
unsynced without changing its timestamp, then runs the regular sync.

`plot_views` definitions are accepted, stored, backed up, and synchronized, but there
is no UI to create or display them.

For deployment steps, ports, HTTPS, and backup instructions, see
[`docs/self_hosting.md`](../../docs/self_hosting.md) and
[`docs/networking.md`](../../docs/networking.md).

## Verification

Frontend tests cover backup and client sync behavior in
`frontend/src/test/backup.test.ts`, `syncClient.test.ts`, and `unsynced.test.ts`.
Backend authentication and sync protocol tests are in `backend/tests/`.
