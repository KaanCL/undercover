import { useSteps } from "./api";
import { time } from "./format";

export function Steps({ claimId }: Readonly<{ claimId: string }>) {
  const { data: steps = [] } = useSteps(claimId);
  return (
    <section className="panel">
      <h2>What the agent did</h2>
      {steps.length === 0 && <p>Nothing yet.</p>}
      <ol className="steps" aria-live="polite">
        {steps.map((step, index) => (
          <li key={`${step.created_at} ${String(index)}`}>
            <strong>{step.title}</strong>
            {step.detail && <div>{step.detail}</div>}
            <div className="muted">{time(step.created_at)}</div>
          </li>
        ))}
      </ol>
    </section>
  );
}
