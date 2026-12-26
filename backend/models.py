"""What the API accepts and returns."""

from typing import Literal

from pydantic import BaseModel

State = Literal["waiting", "in_progress", "waiting_for_sign_off", "decided"]
DecisionType = Literal["approve", "decline", "refer"]


class Document(BaseModel):
    text: str


class Handler(BaseModel):
    handler_id: str
    name: str


class Decision(BaseModel):
    decided_by: str
    decision: DecisionType
    payout: float
    reasons: str
    policy_section: str
    decided_at: str


class ClaimSummary(BaseModel):
    claim_id: str
    customer_name: str
    claim_type: str
    summary: str
    submitted_on: str
    amount_claimed: float
    state: State
    decision: Decision | None
    paid_amount: float | None


class Item(BaseModel):
    description: str
    category: str
    amount: float


class ClaimDocument(BaseModel):
    name: str
    type: str
    content: str


class Trip(BaseModel):
    destination: str
    departs_on: str
    returns_on: str
    trip_cost: float


class Policy(BaseModel):
    policy_id: str
    plan: str
    add_ons: list[str]
    purchased_on: str
    trip: Trip
    travelers: list[str]
    status: str


class PlanTerms(BaseModel):
    name: str
    trip_cancellation_max: float
    trip_delay_waiting_hours: int
    trip_delay_max: float
    baggage_delay_waiting_hours: int
    baggage_delay_max: float
    baggage_max: float
    per_item_limit: float
    passport_max: float
    emergency_medical_max: float
    deductible: float


class PreviousClaim(BaseModel):
    claim_id: str
    filed_on: str
    incident_date: str
    claim_type: str
    summary: str
    outcome: str
    amount_paid: float


class Customer(BaseModel):
    """A customer without their contact details or date of birth."""

    name: str
    customer_since: str
    previous_claims: list[PreviousClaim]


class Claim(ClaimSummary):
    incident_date: str
    incident_location: str
    story: str
    items: list[Item]
    documents: list[ClaimDocument]
    policy: Policy
    plan_terms: PlanTerms
    customer: Customer
    decisions: list[Decision]
    signed_off_by: str | None
    paid_at: str | None
