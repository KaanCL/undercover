import { type SubmitEvent, useState } from "react";
import {
  changeDecision,
  type Claim,
  type DecisionType,
  signOff,
  useHandlers,
} from "./api";
import { useLanguage } from "./language";

function HandlerSelect() {
  const { t } = useLanguage();
  const { data: handlers = [] } = useHandlers();
  return (
    <label>
      {t.handler}
      <select name="handler" required defaultValue="">
        <option value="" disabled>
          {t.chooseName}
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
  const { t } = useLanguage();
  const [decision, setDecision] = useState<DecisionType>("approve");
  return (
    <>
      <label>
        {t.newDecision}
        <select
          name="decision"
          value={decision}
          onChange={(event) => {
            setDecision(event.target.value as DecisionType);
          }}
        >
          <option value="approve">{t.approveAndPay}</option>
          <option value="decline">{t.decisions.decline}</option>
          <option value="refer">{t.decisions.refer}</option>
        </select>
      </label>
      {decision === "approve" && (
        <label>
          {t.payoutInDollars}
          <input name="payout" type="number" min="0.01" step="0.01" required />
        </label>
      )}
      <label>
        {t.policySection}
        <input
          name="section"
          required
          defaultValue={claim.decision?.policy_section}
        />
      </label>
      <label>
        {t.reason}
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
  const { t, money } = useLanguage();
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
      <h2>{t.review}</h2>
      {error && <p role="alert">{error}</p>}
      {claim.state === "waiting_for_sign_off" && claim.decision && (
        <form
          onSubmit={(event) => {
            submit(event, (form) =>
              signOff(claim.claim_id, form.get("handler") as string),
            );
          }}
        >
          <p>{t.needsSignOff(money(claim.decision.payout))}</p>
          <HandlerSelect />
          <button type="submit">{t.signOff}</button>
        </form>
      )}
      <details>
        <summary>{t.changeDecision}</summary>
        <form
          onSubmit={(event) => {
            submit(event, (form) =>
              changeDecision(claim.claim_id, readChange(form)),
            );
          }}
        >
          <HandlerSelect />
          <ChangeFields claim={claim} />
          <button type="submit">{t.save}</button>
        </form>
      </details>
    </section>
  );
}
