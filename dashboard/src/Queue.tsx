import { type ClaimSummary, type State, useClaims } from "./api";
import { Badge, DecisionBadge } from "./Badge";
import { useLanguage } from "./language";
import { Loading } from "./Loading";

function Row({ claim }: Readonly<{ claim: ClaimSummary }>) {
  const { money, label } = useLanguage();
  const { decision } = claim;
  return (
    <tr>
      <td>
        <a className="code" href={`#/claims/${claim.claim_id}`}>
          {claim.claim_id}
        </a>
      </td>
      <td>
        <strong>{claim.customer_name}</strong>
        <div className="muted">{claim.summary}</div>
      </td>
      <td>{label(claim.claim_type)}</td>
      <td className="number">{money(claim.amount_claimed)}</td>
      <td>
        <Badge state={claim.state} />
      </td>
      <td>{decision && <DecisionBadge decision={decision.decision} />}</td>
      <td className="number">{decision && money(decision.payout)}</td>
    </tr>
  );
}

export function Queue() {
  const { t } = useLanguage();
  const { data: claims, error } = useClaims();
  if (!claims) return <Loading error={error} />;

  return (
    <>
      <h1>{t.claimsQueue}</h1>
      <dl className="counts">
        {(Object.keys(t.states) as State[]).map((state) => (
          <div key={state} className={`count ${state}`}>
            <dt>{t.states[state]}</dt>
            <dd>{claims.filter((claim) => claim.state === state).length}</dd>
          </div>
        ))}
      </dl>
      <section className="panel scroll">
        <table>
          <thead>
            <tr>
              <th>{t.claim}</th>
              <th>{t.customer}</th>
              <th>{t.type}</th>
              <th className="number">{t.claimed}</th>
              <th>{t.state}</th>
              <th>{t.decision}</th>
              <th className="number">{t.payout}</th>
            </tr>
          </thead>
          <tbody>
            {claims.map((claim) => (
              <Row key={claim.claim_id} claim={claim} />
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
