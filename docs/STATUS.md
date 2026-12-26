# Status

The pilot is built, from `docs/PLAN.md`.

- `backend/`: the records in SQLite, the API, and the rules for decisions, payments and sign-off
- `agent/`: the UnderCover Agent, which works claims through the API. Its instructions are in `backend/instructions.md`
- `dashboard/`: the queue, each claim in full with the agent's steps as it works, sign-off, changing a decision, and the agent's instructions
  - It is in English or Turkish, chosen at the top of the page. The text is in `dashboard/src/strings.ts`. The agent gives its reasons in both languages; claims, documents and its other words stay in English. A handler's reason shows as they wrote it
- `e2e/`: Playwright tests of the dashboard, with their own ports and database

## Commands

- `npm run dev`: start the backend on port 8000 and the dashboard at http://localhost:5173. The first start loads the records
- `uv run -m agent`: work every waiting claim in queue order. The backend must be running
- `uv run -m agent CLM-1001`: work one waiting claim
- `uv run -m backend.seed`: reset the database, so every claim is waiting
- `npm run check`: run every check
- `npm run e2e`: run only the end-to-end tests, which can run beside `npm run dev`

## Settings

- `OPENROUTER_API_KEY` in `.env`: the agent's key
- `MODEL_NAME` in `.env`: another model in place of `openai/gpt-6-luna`
- `UNDERCOVER_DB`: another database file in place of `backend/undercover.db`

## Good to know

- A run stopped by force can leave its claim in progress. `uv run -m backend.seed` resets it, with every other claim.
- A paid claim is final. A handler can change any other decision.
- The agent works without the claims manual, so some claims that depend on it will be decided wrongly.
