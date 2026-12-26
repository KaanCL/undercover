import type { Claim, Decision } from "./api";

/** Records for the component tests. */
export const approval: Decision = {
  decided_by: "UnderCover Agent",
  decision: "approve",
  payout: 420,
  reasons: "The delay is covered.",
  reasons_tr: "Gecikme teminat kapsamında.",
  policy_section: "3. Trip Delay",
  decided_at: "2026-07-01T10:00:00+00:00",
};

export const waiting: Claim = {
  claim_id: "CLM-1001",
  customer_name: "Maya Patel",
  claim_type: "trip_delay",
  summary: "Flight home canceled",
  submitted_on: "2026-06-24",
  amount_claimed: 420,
  state: "waiting",
  decision: null,
  paid_amount: null,
  incident_date: "2026-06-18",
  incident_location: "Rome, Italy",
  story: "My flight home was canceled.",
  items: [{ description: "Hotel", category: "accommodation", amount: 420 }],
  documents: [
    { name: "Hotel receipt", type: "receipt", content: "Total: $420.00" },
  ],
  policy: {
    policy_id: "POL-2001",
    add_ons: [],
    purchased_on: "2026-04-22",
    trip: {
      destination: "Rome, Italy",
      departs_on: "2026-06-10",
      returns_on: "2026-06-18",
      trip_cost: 3100,
    },
    travelers: ["Maya Patel"],
  },
  plan_terms: { name: "UnderCover Premium" },
  customer: { customer_since: "2023-04-11", previous_claims: [] },
  decisions: [],
  signed_off_by: null,
  paid_at: null,
};

export const paid: Claim = {
  ...waiting,
  state: "decided",
  decision: approval,
  decisions: [approval],
  paid_amount: 420,
  paid_at: "2026-07-01T10:00:01+00:00",
};
