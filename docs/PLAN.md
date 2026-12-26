# Plan: the claims pilot

The pilot has three parts. The backend holds the records and enforces the rules. The agent decides claims by calling the backend. The dashboard shows the team what is happening.

```
data/*.json ──seed──> SQLite <── backend (FastAPI) <──HTTP── agent (command line)
                                      ^
                                      └──HTTP── dashboard (React)
```

## Main design choices

**The rules live in the backend, not in the prompt.** A prompt is a request, and a model can ignore it. The backend refuses a payment over the limit whoever asks for it.

**Four claim states.**

| State | Meaning | Next |
|---|---|---|
| `waiting` | In the queue | `in_progress` when the agent starts |
| `in_progress` | The agent is working on it | One of the two below, or back to `waiting` if the run ends without a decision |
| `waiting_for_sign_off` | Approved for more than $1,000 | `decided` when a handler signs off or changes the decision |
| `decided` | Approved up to $1,000, declined or referred | Stays `decided`; a handler can change the decision until it is paid |

The decision (`approve`, `decline` or `refer`) is a separate field, so a referred claim shows as decided with the decision "refer".

**Payment rules.** The backend accepts a payment only if the claim is approved, the amount equals the approved payout, the claim is not already paid and, over the limit, a handler has signed off. The exact match stops a large payout being split into small ones. The limit comes from `data/company.json`.

**Signing off releases the payment.** The agent has finished by then, so the sign-off operation also makes the payment, through the same checks. The handler clicks once.

**Handlers have the last word.** A handler can change any decision until the claim is paid: decline an approval, approve a decline, change a payout or settle a referral. They give their name and a reason. The agent's original decision is kept and shown beside the new one. A handler's approval counts as the sign-off and releases the payment. This goes beyond the spec, at the forward deployed engineer's request. A paid claim is locked, since getting money back is a different process.

**The agent sees only what it needs.** It gets the customer's name and claim history, but not their email, phone, address or date of birth. It never gets the claims manual or anything in `data/evals/`.

**The dashboard polls.** It asks for updates every two seconds. This is much simpler than a live connection and quick enough for watching an agent.

**Few new parts.** Python's built-in `sqlite3` rather than an ORM, and a small hash route rather than a router library. No new dependencies.

## API

| Operation | Route | Used by |
|---|---|---|
| `list_claims` | `GET /api/claims` | Agent, dashboard |
| `get_claim` | `GET /api/claims/{claim_id}` | Agent, dashboard |
| `get_policy_wording` | `GET /api/policy-wording` | Agent |
| `get_instructions` | `GET /api/instructions` | Agent, dashboard |
| `list_handlers` | `GET /api/handlers` | Dashboard |
| `start_claim` | `POST /api/claims/{claim_id}/start` | Agent |
| `release_claim` | `POST /api/claims/{claim_id}/release` | Agent |
| `add_step` | `POST /api/claims/{claim_id}/steps` | Agent |
| `list_steps` | `GET /api/claims/{claim_id}/steps` | Dashboard |
| `decide_claim` | `POST /api/claims/{claim_id}/decision` | Agent |
| `pay_claim` | `POST /api/claims/{claim_id}/payment` | Agent |
| `sign_off_claim` | `POST /api/claims/{claim_id}/sign-off` | Dashboard |
| `change_decision` | `POST /api/claims/{claim_id}/change-decision` | Dashboard |

An action that breaks a rule returns 409 with a plain sentence saying why.

## Phase 1: Records and reading

Load `data/` into SQLite and serve it. This comes first because everything else reads from it.

- `backend/seed.py` creates the tables and loads the records. `uv run -m backend.seed` resets the database, and the backend seeds itself on first start.
- The database is `backend/undercover.db`, already ignored by git. `UNDERCOVER_DB` points to another file for tests.
- The read operations: claims, one claim with its policy, plan terms and customer history, the policy wording and the handlers.
- Remove two stray blank lines from `e2e/health.spec.ts`. They fail Prettier today, which would block every TypeScript commit.

Success criteria:

- [x] `uv run -m backend.seed` runs twice in a row and leaves 25 claims, all `waiting`
- [x] `GET /api/claims` returns CLM-1001 to CLM-1025 in order
- [x] `GET /api/claims/CLM-1001` returns the story, items, documents, Premium plan terms and one previous claim, with no email, phone, address or date of birth
- [x] `GET /api/claims/CLM-9999` returns 404
- [x] A test confirms that every operation has an `operation_id` and a docstring, and no optional inputs
- [x] `git grep evals backend agent` finds nothing
- [x] `npm run check:python` and `npm run check:ts` pass

## Phase 2: Decisions, payments and sign-off

Add the operations that change a claim, with the rules above. They come before the agent so that the limits exist before anything can test them.

- Start, release, steps, decision, payment, sign-off and a handler's change of decision.
- A decision has the decision, the payout, the reasons and the policy section, all required. The payout is above zero for an approval and zero otherwise.
- Starting a claim is a single conditional update, so two runs cannot take the same claim.

Success criteria, each covered by a test:

- [ ] An approval of exactly $1,000.00 is `decided` and can be paid
- [ ] An approval of $1,000.01 is `waiting_for_sign_off`, and paying it returns 409 and records no payment
- [ ] Signing off that claim records the handler, pays it and makes it `decided`
- [ ] A handler can decline an over-limit approval, approve a declined claim and settle a referred one, and an approval is then paid
- [ ] After a change, the claim shows both decisions, the handler and their reason
- [ ] Changing a paid claim, or one the agent has not decided, returns 409
- [ ] A second payment, a different amount, and a payment on a declined or referred claim each return 409
- [ ] Starting a claim that is not waiting, and deciding one that is not in progress, each return 409
- [ ] An approval with a zero payout, and a decline with a payout, each return 422
- [ ] The same over-limit path works with `curl` against a running backend
- [ ] `npm run check:python` passes

## Phase 3: The agent

Build the UnderCover Agent with `create_agent`.

- Its instructions are in `backend/instructions.md`, and it reads them through the API. They set the goal, the three decisions, how to work out a payout and how to explain it. They are written from the spec and the policy wording, not from individual claims.
- Four tools: `read_claim`, `read_policy_wording`, `record_decision` and `pay_claim`. When the backend refuses something, the tool gives the agent the reason.
- `run(claim_id, thread_id)` starts the claim, streams the agent's work and records each step as it happens.
- `uv run -m agent` works every waiting claim in queue order, and `uv run -m agent CLM-1001` works one.
- If a run ends without a decision, the claim goes back to waiting and the queue moves on. An error, such as a missing key, also returns the claim, then stops the run and shows the error.

Success criteria:

- [ ] With a stub model, tests cover an approval that is paid, a decline, a referral, a blocked payment over $1,000, a run with no decision and a run with an error
- [ ] A test confirms the agent's tools are exactly the four above, so it has no way to sign off or change a decision
- [ ] `uv run -m agent CLM-1001` with the real model records a decision, reasons, a policy section and its steps
- [ ] `npm run check:python` passes

## Phase 4: The dashboard: queue, claims and instructions

Build the screens for reading, in the brand's fonts and colors, in light and dark mode following the computer's setting.

- **Queue:** each claim with its customer, type, amount claimed, state, decision and payout, and a count for each state.
- **Claim:** the story, items, documents, policy, claim history and the agent's decision with its reasons.
- **Instructions:** the agent's instructions, read only.

Success criteria:

- [ ] Component tests cover the three screens, including a claim with no decision yet
- [ ] In the browser, the queue shows 25 claims, and opening CLM-1001 shows its story, documents and decision
- [ ] The instructions page has nothing to edit
- [ ] Light and dark mode are readable, checked with screenshots, and the browser console has no errors
- [ ] `npm run check:ts` passes

## Phase 5: The dashboard: live steps, sign-off and changes

Add the two parts where people and the agent meet.

- The claim page shows the agent's steps in order, and the queue and claim pages update every two seconds.
- A claim waiting for sign-off shows the payout, a list to choose the handler from, since there is no sign-in, and a "Sign off and pay" button.
- A decided or waiting claim that is not paid has a "Change decision" form: handler, decision, payout, policy section and reason.

Success criteria:

- [ ] Component tests cover the steps, the polling, the sign-off and the change of decision
- [ ] With the claim page open and the agent running on that claim, new steps appear without a refresh
- [ ] In the browser, signing off an over-limit claim shows it as decided and paid, with the handler's name
- [ ] In the browser, changing a referred claim to an approval shows both decisions and the payment
- [ ] `npm run check:ts` passes

## Phase 6: End to end

Prove the whole pilot works together.

- Playwright tests run on their own ports with their own database, so they never touch the claims in `npm run dev`. They play the agent's part through the API, with no model.
- They cover the queue, reading a claim, the instructions, a blocked payment, a sign-off and a changed decision.
- The real agent works the full queue once.

Success criteria:

- [ ] `npm run e2e` passes while `npm run dev` is running, and leaves its claims unchanged
- [ ] After a reset, `uv run -m agent` leaves no claim `waiting` or `in_progress`
- [ ] No claim over $1,000 is paid without a sign-off after that run
- [ ] `docs/STATUS.md` says what is built and lists every command
- [ ] `npm run check` passes

## Limits of the pilot

- The agent works without the claims manual, as the spec asks. `data/README.md` says some claims need rules found only there, so expect it to get some of those wrong.
- There is no sign-in, so the backend trusts whoever calls the sign-off and change operations. The agent has no tool for either.
- Claims come only from `data/claims.json`. There is no form for new claims.
- Comparing the agent's decisions with the handlers' is not part of this build. It means opening `data/evals/`, which needs your say-so.
