import { useSteps } from "./api";
import { useLanguage } from "./language";

export function Steps({ claimId }: Readonly<{ claimId: string }>) {
  const { t, time, label } = useLanguage();
  const { data: steps = [] } = useSteps(claimId);
  return (
    <section className="panel">
      <h2>{t.steps}</h2>
      {steps.length === 0 && <p>{t.noSteps}</p>}
      <ol className="steps" aria-live="polite">
        {steps.map((step, index) => (
          <li key={`${step.created_at} ${String(index)}`}>
            <strong>{label(step.title)}</strong>
            {step.detail && <div>{step.detail}</div>}
            <div className="muted">{time(step.created_at)}</div>
          </li>
        ))}
      </ol>
    </section>
  );
}
