import { useCallback, useEffect, useState } from "react";

export type State =
  "waiting" | "in_progress" | "waiting_for_sign_off" | "decided";
export type DecisionType = "approve" | "decline" | "refer";

export interface Decision {
  decided_by: string;
  decision: DecisionType;
  payout: number;
  reasons: string;
  reasons_tr: string;
  policy_section: string;
  decided_at: string;
}

export interface ClaimSummary {
  claim_id: string;
  customer_name: string;
  claim_type: string;
  summary: string;
  submitted_on: string;
  amount_claimed: number;
  state: State;
  decision: Decision | null;
  paid_amount: number | null;
}

interface PreviousClaim {
  claim_id: string;
  incident_date: string;
  claim_type: string;
  summary: string;
  outcome: string;
  amount_paid: number;
}

export interface Claim extends ClaimSummary {
  incident_date: string;
  incident_location: string;
  story: string;
  items: { description: string; category: string; amount: number }[];
  documents: { name: string; type: string; content: string }[];
  policy: {
    policy_id: string;
    add_ons: string[];
    purchased_on: string;
    trip: {
      destination: string;
      departs_on: string;
      returns_on: string;
      trip_cost: number;
    };
    travelers: string[];
  };
  plan_terms: { name: string };
  customer: { customer_since: string; previous_claims: PreviousClaim[] };
  decisions: Decision[];
  signed_off_by: string | null;
  paid_at: string | null;
}

export interface Step {
  title: string;
  detail: string;
  created_at: string;
}

export interface Handler {
  handler_id: string;
  name: string;
}

export interface ChangedDecision {
  handler_id: string;
  decision: DecisionType;
  payout: number;
  reasons: string;
  policy_section: string;
}

const POLL_MS = 2000;

async function request(path: string, options?: RequestInit): Promise<unknown> {
  const response = await fetch(path, options);
  if (response.status === 409) {
    const { detail } = (await response.json()) as { detail: string };
    throw new Error(detail);
  }
  if (!response.ok) {
    throw new Error(`The backend returned ${String(response.status)}.`);
  }
  return response.json();
}

function post(path: string, body: unknown) {
  return request(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export const signOff = (claimId: string, handlerId: string) =>
  post(`/api/claims/${claimId}/sign-off`, { handler_id: handlerId });
export const changeDecision = (claimId: string, change: ChangedDecision) =>
  post(`/api/claims/${claimId}/change-decision`, change);

interface Loaded<T> {
  data: T | undefined;
  error: string | undefined;
  refresh: () => void;
}

/** Loads a path and keeps it up to date. */
function useData(path: string): Loaded<unknown> {
  const [data, setData] = useState<unknown>();
  const [error, setError] = useState<string>();

  const refresh = useCallback(() => {
    void request(path).then(setData, (reason: unknown) => {
      setError(String(reason));
    });
  }, [path]);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, POLL_MS);
    return () => {
      clearInterval(timer);
    };
  }, [refresh]);

  return { data, error, refresh };
}

export const useClaims = () => useData("/api/claims") as Loaded<ClaimSummary[]>;
export const useClaim = (claimId: string) =>
  useData(`/api/claims/${claimId}`) as Loaded<Claim>;
export const useSteps = (claimId: string) =>
  useData(`/api/claims/${claimId}/steps`) as Loaded<Step[]>;
export const useHandlers = () => useData("/api/handlers") as Loaded<Handler[]>;
export const useInstructions = () =>
  useData("/api/instructions") as Loaded<{ text: string }>;
