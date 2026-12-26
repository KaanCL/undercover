import { type Claim, useClaim } from "./api";
import { Badge } from "./Badge";
import { DecisionPanel } from "./DecisionPanel";
import { HandlerActions } from "./HandlerActions";
import { Steps } from "./Steps";
import { date, label, money } from "./format";
import { Loading } from "./Loading";

function Request({ claim }: Readonly<{ claim: Claim }>) {
  return (
    <>
      <section className="panel">
        <h2>What happened</h2>
        <p className="muted">
          {date(claim.incident_date)}, {claim.incident_location}
        </p>
        <p>{claim.story}</p>
      </section>
      <section className="panel">
        <h2>Items claimed</h2>
        <table>
          <tbody>
            {claim.items.map((item) => (
              <tr key={item.description}>
                <td>{item.description}</td>
                <td className="muted">{label(item.category)}</td>
                <td className="number">{money(item.amount)}</td>
              </tr>
            ))}
            <tr>
              <th scope="row" colSpan={2}>
                Total
              </th>
              <td className="number">{money(claim.amount_claimed)}</td>
            </tr>
          </tbody>
        </table>
      </section>
      <section className="panel">
        <h2>Documents</h2>
        {claim.documents.map((document) => (
          <details key={document.name} open>
            <summary>{document.name}</summary>
            <p className="document">{document.content}</p>
          </details>
        ))}
      </section>
    </>
  );
}

function PolicyPanel({ claim }: Readonly<{ claim: Claim }>) {
  const { policy, plan_terms: plan } = claim;
  return (
    <section className="panel">
      <h2>Policy</h2>
      <dl className="facts">
        <dt>Policy</dt>
        <dd className="code">{policy.policy_id}</dd>
        <dt>Plan</dt>
        <dd>{plan.name}</dd>
        <dt>Add-ons</dt>
        <dd>{policy.add_ons.map(label).join(", ") || "None"}</dd>
        <dt>Purchased</dt>
        <dd>{date(policy.purchased_on)}</dd>
        <dt>Trip</dt>
        <dd>
          {policy.trip.destination}, {date(policy.trip.departs_on)} to{" "}
          {date(policy.trip.returns_on)}
        </dd>
        <dt>Trip cost</dt>
        <dd className="code">{money(policy.trip.trip_cost)}</dd>
        <dt>Travelers</dt>
        <dd>{policy.travelers.join(", ")}</dd>
      </dl>
    </section>
  );
}

function History({ claim }: Readonly<{ claim: Claim }>) {
  const { customer_since: since, previous_claims: previous } = claim.customer;
  return (
    <section className="panel">
      <h2>Claim history</h2>
      <p className="muted">Customer since {date(since)}</p>
      {previous.length === 0 && <p>No earlier claims.</p>}
      {previous.map((earlier) => (
        <p key={earlier.claim_id}>
          <span className="code">{earlier.claim_id}</span> {earlier.summary}
          <br />
          <span className="muted">
            {date(earlier.incident_date)}, {earlier.outcome},{" "}
            {money(earlier.amount_paid)}
          </span>
        </p>
      ))}
    </section>
  );
}

export function ClaimPage({ claimId }: Readonly<{ claimId: string }>) {
  const { data: claim, error, refresh } = useClaim(claimId);
  if (!claim) return <Loading error={error} />;

  return (
    <>
      <a href="#/">Back to the queue</a>
      <header className="title">
        <h1>{claim.customer_name}</h1>
        <span className="code">{claim.claim_id}</span>
        <Badge state={claim.state} />
      </header>
      <p>
        {label(claim.claim_type)}: {claim.summary}. Submitted{" "}
        {date(claim.submitted_on)}.
      </p>
      <div className="columns">
        <div>
          <Request claim={claim} />
        </div>
        <div>
          <DecisionPanel claim={claim} />
          {claim.decision && claim.paid_amount === null && (
            <HandlerActions claim={claim} onDone={refresh} />
          )}
          <Steps claimId={claim.claim_id} />
          <PolicyPanel claim={claim} />
          <History claim={claim} />
        </div>
      </div>
    </>
  );
}
