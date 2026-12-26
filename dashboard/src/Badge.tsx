import type { DecisionType, State } from "./api";
import { useLanguage } from "./language";

export function Badge({ state }: Readonly<{ state: State }>) {
  const { t } = useLanguage();
  return <span className={`badge ${state}`}>{t.states[state]}</span>;
}

export function DecisionBadge({
  decision,
}: Readonly<{ decision: DecisionType }>) {
  const { t } = useLanguage();
  return <span className={`badge ${decision}`}>{t.decisions[decision]}</span>;
}
