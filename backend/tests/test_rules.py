import pytest

CLAIM = "/api/claims/CLM-1001"


def decision(kind, payout):
    return {
        "decision": kind,
        "payout": payout,
        "reasons": "The delay is covered.",
        "reasons_tr": "Gecikme teminat kapsamında.",
        "policy_section": "3. Trip Delay",
    }


def change(kind, payout):
    body = {**decision(kind, payout), "handler_id": "HND-01"}
    del body["reasons_tr"]
    return body


@pytest.fixture
def decide(client):
    """Start CLM-1001 and record the agent's decision on it."""

    def start_and_decide(kind, payout):
        client.post(f"{CLAIM}/start")
        return client.post(f"{CLAIM}/decision", json=decision(kind, payout))

    return start_and_decide


def pay(client, amount):
    return client.post(f"{CLAIM}/payment", json={"amount": amount})


def test_payout_at_the_limit_is_paid_without_sign_off(client, decide):
    assert decide("approve", 1000.00).json()["state"] == "decided"
    paid = pay(client, 1000.00)
    assert paid.status_code == 200
    assert paid.json()["paid_amount"] == 1000


def test_payout_over_the_limit_is_blocked(client, decide):
    assert decide("approve", 1000.01).json()["state"] == "waiting_for_sign_off"
    blocked = pay(client, 1000.01)
    assert blocked.status_code == 409
    assert "until a handler signs off" in blocked.json()["detail"]
    assert client.get(CLAIM).json()["paid_amount"] is None


def test_sign_off_pays_the_claim(client, decide):
    decide("approve", 1000.01)
    claim = client.post(f"{CLAIM}/sign-off", json={"handler_id": "HND-01"}).json()
    assert claim["state"] == "decided"
    assert claim["signed_off_by"] == "Dana Whitfield"
    assert claim["paid_amount"] == 1000.01


def test_sign_off_needs_a_claim_waiting_for_it_and_a_real_handler(client, decide):
    decide("approve", 500)
    sign_off = f"{CLAIM}/sign-off"
    assert client.post(sign_off, json={"handler_id": "HND-01"}).status_code == 409
    assert client.post(sign_off, json={"handler_id": "HND-99"}).status_code == 404


def test_handler_declines_an_approval_over_the_limit(client, decide):
    decide("approve", 2000)
    response = client.post(f"{CLAIM}/change-decision", json=change("decline", 0))
    claim = response.json()
    assert claim["state"] == "decided"
    assert claim["paid_amount"] is None
    assert claim["signed_off_by"] is None
    assert pay(client, 2000).status_code == 409


@pytest.mark.parametrize("kind", ["decline", "refer"])
def test_handler_approves_and_pays(client, decide, kind):
    decide(kind, 0)
    response = client.post(f"{CLAIM}/change-decision", json=change("approve", 1500))
    claim = response.json()
    assert claim["paid_amount"] == 1500
    assert claim["signed_off_by"] == "Dana Whitfield"
    made = [(d["decided_by"], d["decision"]) for d in claim["decisions"]]
    assert made == [("UnderCover Agent", kind), ("Dana Whitfield", "approve")]
    assert claim["decision"] == claim["decisions"][-1]
    assert claim["decision"]["reasons_tr"] == "The delay is covered."


def test_change_needs_an_unpaid_decision(client, decide):
    path = f"{CLAIM}/change-decision"
    assert client.post(path, json=change("decline", 0)).status_code == 409
    client.post(f"{CLAIM}/start")
    assert client.post(path, json=change("decline", 0)).status_code == 409
    client.post(f"{CLAIM}/decision", json=decision("approve", 420))
    pay(client, 420)
    assert client.post(path, json=change("decline", 0)).status_code == 409
    assert len(client.get(CLAIM).json()["decisions"]) == 1


def test_claim_is_paid_once_in_full(client, decide):
    decide("approve", 420)
    assert pay(client, 100).status_code == 409
    assert pay(client, 420).status_code == 200
    assert pay(client, 420).status_code == 409


@pytest.mark.parametrize("kind", ["decline", "refer"])
def test_only_an_approval_is_paid(client, decide, kind):
    decide(kind, 0)
    assert pay(client, 420).status_code == 409


def test_states_follow_in_order(client):
    decide = f"{CLAIM}/decision"
    assert client.post(decide, json=decision("decline", 0)).status_code == 409
    assert client.post(f"{CLAIM}/start").json()["state"] == "in_progress"
    assert client.post(f"{CLAIM}/start").status_code == 409
    assert client.post(f"{CLAIM}/release").json()["state"] == "waiting"


@pytest.mark.parametrize(
    ("kind", "payout"),
    [("approve", 0), ("approve", 0.001), ("decline", 10), ("refer", 10)],
)
def test_payout_must_match_the_decision(decide, kind, payout):
    assert decide(kind, payout).status_code == 422


def test_steps(client):
    step = {"thread_id": "t1", "title": "Read the claim", "detail": ""}
    client.post(f"{CLAIM}/steps", json=step)
    (saved,) = client.get(f"{CLAIM}/steps").json()
    assert saved["title"] == "Read the claim"
    assert saved["created_at"]
