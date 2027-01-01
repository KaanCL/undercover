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

## Choosing a model and timing the agent

- `uv run -m agent --provider local CLM-1001` uses Ollama at localhost:11434 with
  `qwen-8k`. Start Ollama, run `ollama pull qwen3.5:2b`, then run
  `ollama create qwen-8k -f Modelfile` from the repository root once.
- `uv run -m agent --provider openrouter CLM-1001` uses the configured OpenRouter
  model and may incur charges. This remains the default for normal runs.
- Omit the claim ID to work all waiting claims. Normal runs need the backend.
- `uv run -m agent --benchmark --provider local CLM-1001` uses a fresh temporary
  database and the in-process FastAPI app. No running backend is needed.
  Repeat with `--provider openrouter` to compare the same claim. Without an ID
  each benchmark runs all 25 claims. The model calls are real.
  Times include agent and tool execution, including any cold model load.
  The decided count measures completion, not correctness. No answer key is read.

The agent stops a claim after six consecutive tool rounds that only request
records or after 40 graph steps. It logs the stop, preserves any recorded
decision and returns undecided claims to waiting for the next run. The current
run continues with the next claim.
