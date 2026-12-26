import type { Claim, Decision } from "./api";
import { DecisionBadge } from "./Badge";
import { useLanguage } from "./language";

function DecisionDetails({ decision }: Readonly<{ decision: Decision }>) {
  const { language, t, money, time } = useLanguage();
  return (
    <>
      <p className="outcome">
        <DecisionBadge decision={decision.decision} />
        {decision.payout > 0 && (
          <span className="code">{money(decision.payout)}</span>
        )}
      </p>
      <p>{language === "tr" ? decision.reasons_tr : decision.reasons}</p>
      <p className="muted">
        {t.policySection}: {decision.policy_section}
        <br />
        {decision.decided_by}, {time(decision.decided_at)}
      </p>
    </>
  );
}

function Payment({ claim }: Readonly<{ claim: Claim }>) {
  const { t, money, time } = useLanguage();
  if (claim.paid_amount !== null && claim.paid_at) {
    return <p>{t.paid(money(claim.paid_amount), time(claim.paid_at))}</p>;
  }
  if (claim.state === "waiting_for_sign_off") {
    return <p>{t.paymentWaits}</p>;
  }
  return claim.decision?.decision === "approve" ? <p>{t.notPaid}</p> : null;
}

export function DecisionPanel({ claim }: Readonly<{ claim: Claim }>) {
  const { t } = useLanguage();
  const earlier = claim.decisions.slice(0, -1).reverse();
  return (
    <section className="panel">
      <h2>{t.decision}</h2>
      {claim.decision ? (
        <DecisionDetails decision={claim.decision} />
      ) : (
        <p>{t.noDecision}</p>
      )}
      <Payment claim={claim} />
      {claim.signed_off_by && <p>{t.signedOffBy(claim.signed_off_by)}</p>}
      {earlier.map((decision) => (
        <div key={decision.decided_at + decision.decision} className="earlier">
          <h3>{t.earlierDecision}</h3>
          <DecisionDetails decision={decision} />
        </div>
      ))}
    </section>
  );
}
