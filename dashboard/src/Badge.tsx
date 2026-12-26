import type { State } from "./api";
import { STATES } from "./format";

export function Badge({ state }: Readonly<{ state: State }>) {
  return <span className={`badge ${state}`}>{STATES[state]}</span>;
}
