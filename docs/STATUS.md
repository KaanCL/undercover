# Status

The pilot is being built from `docs/PLAN.md`. Phases 1 to 5 are done.

- `backend/`: the records in SQLite, the API, and the rules for decisions, payments and sign-off
- `agent/`: the UnderCover Agent, which works claims through the API. Its instructions are in `backend/instructions.md`
- `dashboard/`: the queue, each claim in full with the agent's steps as it works, sign-off, changing a decision and the agent's instructions
- `e2e/`: one test of that page

## Commands

- `npm run dev`: start the backend on port 8000 and the dashboard on port 5173. The first start loads the records.
- `uv run -m backend.seed`: reset the database, so every claim is waiting
- `uv run -m agent`: work every waiting claim in queue order. The backend must be running
- `uv run -m agent CLM-1001`: work one waiting claim
- `npm run check`: run every check

The database is `backend/undercover.db`. Set `UNDERCOVER_DB` to use another file.

The agent uses `openai/gpt-6-luna` through OpenRouter. Set `MODEL_NAME` in `.env` to use another model.
