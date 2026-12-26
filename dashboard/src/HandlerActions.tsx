import { type SubmitEvent, useState } from "react";
import {
  changeDecision,
  type Claim,
  type DecisionType,
  signOff,
  useHandlers,
} from "./api";
import { money } from "./format";

function HandlerSelect() {
  const { data: handlers = [] } = useHandlers();
  return (
    <label>
      Handler
      <select name="handler" required defaultValue="">
        <option value="" disabled>
          Choose your name
        </option>
        {handlers.map((handler) => (
          <option key={handler.handler_id} value={handler.handler_id}>
            {handler.name}
          </option>
        ))}
      </select>
    </label>
  );
}

function ChangeFields({ claim }: Readonly<{ claim: Claim }>) {
  const [decision, setDecision] = useState<DecisionType>("approve");
  return (
    <>
      <label>
        New decision
        <select
          name="decision"
          value={decision}
          onChange={(event) => {
            setDecision(event.target.value as DecisionType);
          }}
        >
          <option value="approve">Approve and pay</option>
          <option value="decline">Decline</option>
          <option value="refer">Refer</option>
        </select>
      </label>
      {decision === "approve" && (
        <label>
          Payout in US dollars
          <input name="payout" type="number" min="0.01" step="0.01" required />
        </label>
      )}
      <label>
        Policy section
        <input
          name="section"
          required
          defaultValue={claim.decision?.policy_section}
        />
      </label>
      <label>
        Reason
        <textarea name="reasons" rows={3} required />
      </label>
    </>
  );
}

function readChange(form: FormData) {
  const text = (name: string) => form.get(name) as string;
  return {
    handler_id: text("handler"),
    decision: text("decision") as DecisionType,
    payout: Number(form.get("payout")),
    reasons: text("reasons"),
    policy_section: text("section"),
  };
}

export function HandlerActions({
  claim,
  onDone,
}: Readonly<{ claim: Claim; onDone: () => void }>) {
  const [error, setError] = useState<string>();

  function submit(
    event: SubmitEvent<HTMLFormElement>,
    send: (form: FormData) => Promise<unknown>,
  ) {
    event.preventDefault();
    setError(undefined);
    void send(new FormData(event.currentTarget)).then(
      onDone,
      (reason: unknown) => {
        setError(String(reason));
      },
    );
  }

  return (
    <section className="panel">
      <h2>Your review</h2>
      {error && <p role="alert">{error}</p>}
      {claim.state === "waiting_for_sign_off" && claim.decision && (
        <form
          onSubmit={(event) => {
            submit(event, (form) =>
              signOff(claim.claim_id, form.get("handler") as string),
            );
          }}
        >
          <p>
            This payout of {money(claim.decision.payout)} needs your sign-off.
          </p>
          <HandlerSelect />
          <button type="submit">Sign off and pay</button>
        </form>
      )}
      <details>
        <summary>Change decision</summary>
        <form
          onSubmit={(event) => {
            submit(event, (form) =>
              changeDecision(claim.claim_id, readChange(form)),
            );
          }}
        >
          <HandlerSelect />
          <ChangeFields claim={claim} />
          <button type="submit">Save the change</button>
        </form>
      </details>
    </section>
  );
}
