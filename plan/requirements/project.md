# Project Goals, Architecture, and Roadmap

This page carries forward the product setup goals from the original project plan and
records their current status. It is not a feature-by-feature user guide; the other
requirements pages specify behavior.

## Product goals

- **Public and reusable:** The project is intended for use by anyone. Do not commit
  personal habit histories, real credentials, API keys, or user-specific demo data.
- **Privacy-preserving and local-first:** The browser's IndexedDB is the primary store.
  Tracking and reading local data do not require a network request. Sync is optional.
- **Portable:** Users can export/import their data without a server or synchronize
  across devices with a server they configure and operate.
- **Data-driven:** Habit definitions, input settings, formulas, and colors are stored
  as data rather than hardcoded per user's profile. Targets and plot-view definitions
  were part of the original direction, but target behavior and plot-view UI are not
  implemented; see [future requirements](future.md).
- **Beginner-friendly:** User, self-hosting, networking, and developer documentation
  are part of the product, not an afterthought.
- **Simple deployment configuration:** Prefer a checked-in, editable `docker-compose.yml`
  over requiring users to write `.env` files.

## Architecture

```text
Browser / installable PWA
  React + TypeScript UI
  IndexedDB via Dexie (primary local store)
  Formula evaluation and Analytics
  Optional server URL + API key
          │ HTTPS, REST, CORS, Bearer token
          ▼
Optional self-hosted sync service
  FastAPI + SQLite
  Docker image, persistent bind-mounted data
```

The frontend is a static Vite/React application deployed to GitHub Pages. Its PWA
manifest and generated service worker precache the built app shell. Local records are
read and written through Dexie; UI subscriptions use Dexie's `useLiveQuery`, and remote
synchronization is a separate layer.

The optional backend is a small FastAPI service using SQLite. The repository's
`docker-compose.yml` configures the API key, allowed frontend origins, database path,
and loopback-bound host port. Current networking documentation uses Tailscale serve
for HTTPS access to the private server; Tailscale Funnel and Cloudflare Tunnel are
documented as alternatives. Changing the server URL does not change the client data
model or sync API.

## Data model

The browser and server share four logical collections. The local browser adds a
`synced` flag; the backend schema does not.

| Collection | Main fields and purpose |
|---|---|
| `habits` | Name, emoji, binary/numeric type, unit, `is_good`, first-class `default_value`, `widget_type`, `config_json`, tracker `sort_order`, timestamps and tombstone |
| `habit_logs` | Habit ID, `YYYY-MM-DD` date, numeric/binary value, timestamps and tombstone; one current row per habit/date |
| `derived_metrics` | Name, emoji, unit, `is_good`, formula, `config_json`, timestamps and tombstone; evaluated per date |
| `plot_views` | Title, emoji, `config_json`, sort order, timestamps and tombstone; storage/sync is scaffolded but the app has no plot-view editor or dashboard |

Synced rows use client-generated string IDs and millisecond `updated_at` timestamps.
Deletions are represented by `deleted = 1` tombstones so peers do not resurrect deleted
data. Habit statistical defaults are a schema field; derived-metric statistical and
visual settings currently live in `config_json`. Promoting derived-metric
`default_value` to a first-class column is noted as a future database-migration TODO,
not part of the current UI requirements.

## Original roadmap, reconciled with current behavior

| Original direction | Current status |
|---|---|
| Local habit CRUD, day tracking, history, and JSON backup | Implemented |
| Optional self-hosted sync API, Docker deployment, status UI, and recovery actions | Implemented |
| PWA manifest/service worker and static frontend deployment | Implemented |
| Derived-metric formulas and single-metric grid/bar Analytics | Implemented |
| Configurable counter and preset-accumulator input | Implemented in the shared numeric editor; see [tracker requirements](tracker.md) |
| Targets, target scaling/completion rates, saved multi-metric plot views, dashboard | Preliminary/deferred; no current UI behavior |
| Full onboarding flow, dark mode, and a polished visual redesign | Suggested in the original roadmap, not a current release requirement |

The original target proposal and saved-plot goals are retained, with their open decisions,
in [future requirements](future.md). Do not use the historical sprint plans as the
current behavior contract.

## Deployment and documentation goals

- GitHub Actions builds and deploys the frontend to Pages.
- A separate GitHub Actions workflow publishes the backend Docker image to GHCR for
  `linux/amd64` and `linux/arm64`.
- End users can run the optional server using Docker Compose and persistent SQLite
  storage; see [`docs/self_hosting.md`](../../docs/self_hosting.md).
- HTTPS setup starts with private Tailscale serve. Tunnel alternatives are described in
  [`docs/networking.md`](../../docs/networking.md).
- The README provides a short overview; the [user guide](../../docs/user_guide.md)
  explains daily use; the developer guide covers local setup and extension points.
