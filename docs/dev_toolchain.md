# Developer Toolchain

This guide covers local setup, tests, and the repository's main code locations. For
product behavior and implementation contracts, use the linked requirements pages rather
than duplicating them here.

## Prerequisites

- Node.js LTS and npm for the frontend (the Pages workflow uses Node.js LTS).
- Python 3.14 or later for the backend, as specified in `backend/pyproject.toml`.
- Git.

Verify the tools are available:

```bash
node --version
npm --version
python --version
git --version
```

## Repository map

| Path | Purpose |
|---|---|
| `frontend/src/components/` | Tracker, Analytics, forms, History, and Settings UI |
| `frontend/src/db/` | Dexie schema and local data operations |
| `frontend/src/formula/` | Derived-metric parsing, typing, and evaluation |
| `frontend/src/sync/` | Optional sync client and connection state |
| `frontend/src/test/` | Frontend tests |
| `backend/app/` | FastAPI service, configuration, schema, and sync protocol |
| `backend/tests/` | Backend tests |
| `plan/requirements/` | Maintained product and technical requirements |

## Frontend workflow

Run frontend commands from `frontend/`:

```bash
cd frontend
npm ci
npm run dev       # http://localhost:3000/habit_tracker/
npm test
npm run build     # Type-checks and writes the production app to dist/
npm run preview
```

The `/habit_tracker/` path is the Vite base path. For backend CORS configuration, use
the origin only (`http://localhost:3000`, without the path).

## Backend workflow

Run backend commands from `backend/`, using a Python 3.14+ environment:

```bash
cd backend
python -m pip install -e ".[dev]"
pytest
```

To run the API locally, start it from `backend/` with development-only credentials:

```bash
API_KEY=local-development-only \
CORS_ORIGINS=http://localhost:3000 \
uvicorn app.main:app --reload --host 127.0.0.1 --port 8080
```

Do not use the example API key outside local development.

## Extending the application

When adding or changing a feature, find its behavior contract first and update that
requirement page alongside the implementation. Use the existing database query helpers
for data changes, add focused tests, and keep user-facing guidance in the user guide.

For tracker input changes, the shared numeric editor is
`frontend/src/components/common/NumericEditPopup.tsx`; habit configuration types are
in `frontend/src/types/habit.ts`.

## Further references

- [Project goals and architecture](../plan/requirements/project.md)
- [Requirements index](../plan/requirements.md)
- [Versioning and releases](releasing.md)
