import type { Claim, Decision } from "./api";
import { label, money, time } from "./format";

function DecisionDetails({ decision }: Readonly<{ decision: Decision }>) {
  return (
    <>
      <p className="outcome">
        <strong>{label(decision.decision)}</strong>
        {decision.payout > 0 && (
          <span className="code">{money(decision.payout)}</span>
        )}
      </p>
      <p>{decision.reasons}</p>
      <p className="muted">
        Policy section: {decision.policy_section}
        <br />
        {decision.decided_by}, {time(decision.decided_at)}
      </p>
    </>
  );
}

function payment(claim: Claim) {
  if (claim.paid_amount !== null && claim.paid_at) {
    return `Paid ${money(claim.paid_amount)}, ${time(claim.paid_at)}`;
  }
  if (claim.state === "waiting_for_sign_off") {
    return "Not paid. The payment waits for a handler's sign-off.";
  }
  return claim.decision?.decision === "approve" ? "Not paid" : undefined;
}

export function DecisionPanel({ claim }: Readonly<{ claim: Claim }>) {
  const earlier = claim.decisions.slice(0, -1).reverse();
  return (
    <section className="panel">
      <h2>Decision</h2>
      {claim.decision ? (
        <DecisionDetails decision={claim.decision} />
      ) : (
        <p>No decision yet.</p>
      )}
      {claim.decision && <p>{payment(claim)}</p>}
      {claim.signed_off_by && <p>Signed off by {claim.signed_off_by}</p>}
      {earlier.map((decision) => (
        <div key={decision.decided_at + decision.decision} className="earlier">
          <h3>Earlier decision</h3>
          <DecisionDetails decision={decision} />
        </div>
      ))}
    </section>
  );
}
