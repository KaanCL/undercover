import { type ClaimSummary, type State, useClaims } from "./api";
import { Badge } from "./Badge";
import { label, money, STATES } from "./format";
import { Loading } from "./Loading";

function Row({ claim }: Readonly<{ claim: ClaimSummary }>) {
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
      <td>{decision && label(decision.decision)}</td>
      <td className="number">{decision && money(decision.payout)}</td>
    </tr>
  );
}

export function Queue() {
  const { data: claims, error } = useClaims();
  if (!claims) return <Loading error={error} />;

  return (
    <>
      <h1>Claims queue</h1>
      <dl className="counts">
        {(Object.keys(STATES) as State[]).map((state) => (
          <div key={state} className={`count ${state}`}>
            <dt>{STATES[state]}</dt>
            <dd>{claims.filter((claim) => claim.state === state).length}</dd>
          </div>
        ))}
      </dl>
      <section className="panel scroll">
        <table>
          <thead>
            <tr>
              <th>Claim</th>
              <th>Customer</th>
              <th>Type</th>
              <th className="number">Claimed</th>
              <th>State</th>
              <th>Decision</th>
              <th className="number">Payout</th>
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
