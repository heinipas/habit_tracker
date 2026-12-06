# Versions and Releases

The project has two independently versioned parts: the frontend app and the optional
sync server. Their version numbers do not have to match.

## What the two versions mean

| Part | Version is set in | Current version | What it identifies |
|---|---|---:|---|
| Frontend app | [`frontend/package.json`](../frontend/package.json) and `package-lock.json` | `0.2.0` | The app shown in the footer and deployed to GitHub Pages |
| Sync server | [`backend/pyproject.toml`](../backend/pyproject.toml) | `0.1.1` | The self-hosted backend package and its default reported version |

Use the familiar `MAJOR.MINOR.PATCH` shape: increment **PATCH** for fixes and
**MINOR** for features. Before `1.0.0`, these version numbers do not promise that
changes are backward-compatible. Reserve `1.0.0` for when the product is ready to make
a stable compatibility promise.

## What publishing does today

- **Push to `main`:** GitHub Pages deploys the frontend. When backend files change, the
  backend workflow also publishes the `latest` server image.
- **Push a Git tag such as `v0.1.2`:** the backend workflow publishes the server image
  tagged `0.1.2` and reports that version in its health response. This does **not**
  deploy the frontend.

So, changing the frontend version and deploying it does not require a Git tag. To
publish a numbered backend image, update the backend version and tag the intended
commit with the matching `vX.Y.Z` version. The tag and backend version should match.
The current tag workflow is for the backend only; do not use a `vX.Y.Z` tag expecting
it to release both parts.

## When changing versions

- **Frontend-only change:** update the version in `frontend/package.json` and
  `frontend/package-lock.json`, run frontend tests/build, and merge to `main`.
- **Backend change:** update the version in `backend/pyproject.toml`, run backend tests,
  and merge to `main`. This updates `latest`; to publish a numbered image, tag that
  commit with the matching `vX.Y.Z`.
- **Both parts changed:** update each version independently and check the compatibility
  table below. The numbers can differ.

## Frontend and backend compatibility

Different version numbers do not necessarily mean incompatibility. What matters is
whether that frontend can sync with that backend. The app currently displays the
backend version but does not check or block incompatible pairs.

| Frontend | Backend | Compatibility | How verified |
|---|---|---|---|
| `0.2.0` | `0.1.1` | Current versions; not verified together end-to-end | Frontend tests mock the server; backend tests exercise the API separately. |

When a change affects the sync API or stored data, update this table. Only mark a pair
verified after testing that frontend against that backend.

The `/api/v1/` URL is the sync API version, not either app version. JSON backup version
and IndexedDB schema version are also separate; change them only when their respective
data formats or schemas change.
