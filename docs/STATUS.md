# Status

The pilot is being built from `docs/PLAN.md`. Phases 1 and 2 are done.

- `backend/`: the records in SQLite, the API, and the rules for decisions, payments and sign-off
- `agent/`: a hello-world skeleton
- `dashboard/`: one page that shows whether the backend is up
- `e2e/`: one test of that page

## Commands

- `npm run dev`: start the backend on port 8000 and the dashboard on port 5173. The first start loads the records.
- `uv run -m backend.seed`: reset the database, so every claim is waiting
- `npm run check`: run every check

The database is `backend/undercover.db`. Set `UNDERCOVER_DB` to use another file.
