# Agent Guide

## Project overview

Habit Tracker is a local-first React and TypeScript PWA. IndexedDB is the primary
store; an optional FastAPI and SQLite service synchronizes data. Product behavior is
defined in `plan/requirements.md` and its linked pages. User-facing workflows are in
`docs/user_guide.md`; architecture and setup are in `README.md` and `docs/`.

## Working rules

- Never stage or commit changes unless the user explicitly asks.
- Keep requirements and user documentation in sync with behavior changes.
- When requirements or user intent are ambiguous, ask the user rather than choosing
  behavior independently.
- Make the smallest change that satisfies the request and preserve unrelated work.
