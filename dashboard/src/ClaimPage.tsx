import { type Claim, useClaim } from "./api";
import { Badge } from "./Badge";
import { DecisionPanel } from "./DecisionPanel";
import { HandlerActions } from "./HandlerActions";
import { Steps } from "./Steps";
import { useLanguage } from "./language";
import { Loading } from "./Loading";

function Request({ claim }: Readonly<{ claim: Claim }>) {
  const { t, money, date, label } = useLanguage();
  return (
    <>
      <section className="panel">
        <h2>{t.whatHappened}</h2>
        <p className="muted">
          {date(claim.incident_date)}, {claim.incident_location}
        </p>
        <p>{claim.story}</p>
      </section>
      <section className="panel">
        <h2>{t.items}</h2>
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
                {t.total}
              </th>
              <td className="number">{money(claim.amount_claimed)}</td>
            </tr>
          </tbody>
        </table>
      </section>
      <section className="panel">
        <h2>{t.documents}</h2>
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
  const { t, money, date, label } = useLanguage();
  const { policy, plan_terms: plan } = claim;
  return (
    <section className="panel">
      <h2>{t.policy}</h2>
      <dl className="facts">
        <dt>{t.policy}</dt>
        <dd className="code">{policy.policy_id}</dd>
        <dt>{t.plan}</dt>
        <dd>{plan.name}</dd>
        <dt>{t.addOns}</dt>
        <dd>{policy.add_ons.map(label).join(", ") || t.none}</dd>
        <dt>{t.purchased}</dt>
        <dd>{date(policy.purchased_on)}</dd>
        <dt>{t.trip}</dt>
        <dd>
          {policy.trip.destination},{" "}
          {t.tripDates(
            date(policy.trip.departs_on),
            date(policy.trip.returns_on),
          )}
        </dd>
        <dt>{t.tripCost}</dt>
        <dd className="code">{money(policy.trip.trip_cost)}</dd>
        <dt>{t.travelers}</dt>
        <dd>{policy.travelers.join(", ")}</dd>
      </dl>
    </section>
  );
}

function History({ claim }: Readonly<{ claim: Claim }>) {
  const { t, money, date, label } = useLanguage();
  const { customer_since: since, previous_claims: previous } = claim.customer;
  return (
    <section className="panel">
      <h2>{t.history}</h2>
      <p className="muted">{t.customerSince(date(since))}</p>
      {previous.length === 0 && <p>{t.noEarlierClaims}</p>}
      {previous.map((earlier) => (
        <p key={earlier.claim_id}>
          <span className="code">{earlier.claim_id}</span> {earlier.summary}
          <br />
          <span className="muted">
            {date(earlier.incident_date)}, {label(earlier.outcome)},{" "}
            {money(earlier.amount_paid)}
          </span>
        </p>
      ))}
    </section>
  );
}

export function ClaimPage({ claimId }: Readonly<{ claimId: string }>) {
  const { t, date, label } = useLanguage();
  const { data: claim, error, refresh } = useClaim(claimId);
  if (!claim) return <Loading error={error} />;

  return (
    <>
      <a href="#/">{t.back}</a>
      <header className="title">
        <h1>{claim.customer_name}</h1>
        <span className="code">{claim.claim_id}</span>
        <Badge state={claim.state} />
      </header>
      <p>
        {label(claim.claim_type)}: {claim.summary}.{" "}
        {t.submitted(date(claim.submitted_on))}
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
