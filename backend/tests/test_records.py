from backend.seed import seed


def test_queue(client):
    claims = client.get("/api/claims").json()
    assert [claim["claim_id"] for claim in claims] == [
        f"CLM-{number}" for number in range(1001, 1026)
    ]
    assert {claim["state"] for claim in claims} == {"waiting"}
    assert claims[0]["customer_name"] == "Maya Patel"


def test_seed_resets(client):
    seed()
    seed()
    assert len(client.get("/api/claims").json()) == 25


def test_claim(client):
    response = client.get("/api/claims/CLM-1001")
    claim = response.json()
    assert claim["story"].startswith("My flight home from Rome")
    assert len(claim["items"]) == 3
    assert len(claim["documents"]) == 4
    assert claim["policy"]["plan"] == "premium"
    assert claim["plan_terms"]["trip_delay_max"] == 800
    assert set(claim["customer"]) == {"name", "customer_since", "previous_claims"}
    assert len(claim["customer"]["previous_claims"]) == 1
    assert claim["decision"] is None
    assert "maya.patel@example.com" not in response.text


def test_unknown_claim(client):
    response = client.get("/api/claims/CLM-9999")
    assert response.status_code == 404
    assert response.json()["detail"] == "There is no claim CLM-9999."


def test_policy_wording(client):
    text = client.get("/api/policy-wording").json()["text"]
    assert "## 5. Baggage and Personal Effects" in text


def test_instructions(client):
    text = client.get("/api/instructions").json()["text"]
    assert text.startswith("# UnderCover Agent")


def test_handlers(client):
    names = [handler["name"] for handler in client.get("/api/handlers").json()]
    assert names == ["Dana Whitfield", "Marcus Oyelaran", "Priya Raman"]


def test_operations_are_documented_with_no_optional_inputs(client):
    schema = client.get("/openapi.json").json()
    bodies = schema["components"]["schemas"]
    for path in schema["paths"].values():
        for operation in path.values():
            assert "_api_" not in operation["operationId"]
            assert operation["description"]
            assert all(p["required"] for p in operation.get("parameters", []))
            if "requestBody" in operation:
                content = operation["requestBody"]["content"]["application/json"]
                name = content["schema"]["$ref"].split("/")[-1]
                assert operation["requestBody"]["required"]
                assert set(bodies[name]["required"]) == set(bodies[name]["properties"])
