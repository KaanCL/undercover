import type { State } from "./api";
import { useLanguage } from "./language";

export function Badge({ state }: Readonly<{ state: State }>) {
  const { t } = useLanguage();
  return <span className={`badge ${state}`}>{t.states[state]}</span>;
}
