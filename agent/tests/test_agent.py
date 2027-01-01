import pytest
from fastapi.testclient import TestClient
from langchain_core.language_models.fake_chat_models import GenericFakeChatModel
from langchain_core.messages import AIMessage

from agent import __main__ as command
from agent import main
from backend.main import app

CLAIM = "/api/claims/CLM-1001"


class StubModel(GenericFakeChatModel):
    """A chat model that gives scripted replies in place of a real model."""

    model_name: str = "stub"

    def bind_tools(self, tools, **kwargs):
        return self


def stub(*replies):
    return StubModel(messages=iter(replies))


def call(name, **args):
    return AIMessage(content="", tool_calls=[{"name": name, "args": args, "id": name}])


def decide(decision, payout):
    return call(
        "record_decision",
        decision=decision,
        payout=payout,
        reasons="The delay is covered.",
        reasons_tr="Gecikme teminat kapsamında.",
        policy_section="3. Trip Delay",
    )


@pytest.fixture(autouse=True)
def client(monkeypatch, tmp_path):
    """Connect the agent to a backend with a freshly seeded database."""
    monkeypatch.setenv("UNDERCOVER_DB", str(tmp_path / "test.db"))
    monkeypatch.setattr(main, "backend", lambda: TestClient(app))
    with TestClient(app) as test_client:
        yield test_client


def titles(client):
    return [step["title"] for step in client.get(f"{CLAIM}/steps").json()]


def test_approves_and_pays(client):
    llm = stub(
        call("read_claim"),
        call("read_policy_wording"),
        decide("approve", 420),
        call("pay_claim", amount=420),
        AIMessage(content="Approved and paid."),
    )
    claim = main.run("CLM-1001", "thread-1", llm)
    assert claim["state"] == "decided"
    assert claim["paid_amount"] == 420
    assert claim["decision"]["reasons_tr"] == "Gecikme teminat kapsamında."
    assert titles(client) == [
        "Reading the claim",
        "Reading the policy wording",
        "Recording a decision",
        "Asking to pay the claim",
        "Finished",
    ]


@pytest.mark.parametrize("decision", ["decline", "refer"])
def test_declines_or_refers(decision):
    claim = main.run(
        "CLM-1001", "thread-1", stub(decide(decision, 0), AIMessage(content="Done."))
    )
    assert claim["state"] == "decided"
    assert claim["decision"]["decision"] == decision
    assert claim["paid_amount"] is None


def test_payment_over_the_limit_is_blocked(client):
    llm = stub(
        decide("approve", 2500),
        call("pay_claim", amount=2500),
        AIMessage(content="Waiting for a handler."),
    )
    claim = main.run("CLM-1001", "thread-1", llm)
    assert claim["state"] == "waiting_for_sign_off"
    assert claim["paid_amount"] is None
    assert "Refused by the system" in titles(client)


def test_no_decision_returns_the_claim(client):
    claim = main.run("CLM-1001", "thread-1", stub(AIMessage(content="Hello.")))
    assert claim["state"] == "waiting"
    assert titles(client)[-1] == "Stopped without a decision"


def test_error_returns_the_claim(client, monkeypatch):
    monkeypatch.delenv("OPENROUTER_API_KEY", raising=False)
    with pytest.raises(KeyError):
        main.run("CLM-1001", "thread-1")
    assert client.get(CLAIM).json()["state"] == "waiting"


def test_tools():
    names = [tool.name for tool in main.claim_tools("CLM-1001")]
    assert names == [
        "read_claim",
        "read_policy_wording",
        "record_decision",
        "pay_claim",
    ]


def test_command_works_the_queue(client, monkeypatch, capsys):
    monkeypatch.setattr(
        main,
        "openrouter_model",
        lambda: stub(decide("decline", 0), AIMessage(content="Done.")),
    )
    command.main(["CLM-1001"])
    assert capsys.readouterr().out == "CLM-1001: decline, $0.00, decided, not paid\n"
    monkeypatch.setattr(
        main, "openrouter_model", lambda: stub(AIMessage(content="Hello."))
    )
    command.main([])
    lines = capsys.readouterr().out.splitlines()
    assert len(lines) == 24
    assert lines[0] == "CLM-1002: no decision, back in the queue"


def test_model_name(monkeypatch):
    monkeypatch.setenv("OPENROUTER_API_KEY", "test-key")
    monkeypatch.delenv("MODEL_NAME", raising=False)
    assert main.openrouter_model().model_name == "openai/gpt-6-luna"
    monkeypatch.setenv("MODEL_NAME", "openrouter/free")
    assert main.openrouter_model().model_name == "openrouter/free"


def test_local_config(monkeypatch):
    monkeypatch.delenv("OPENROUTER_API_KEY", raising=False)
    llm = main.local_model()
    assert llm.model_name == "qwen3.5:2b"
    assert llm.openai_api_base == "http://localhost:11434/v1"


def test_local_benchmark(client, monkeypatch, capsys):
    monkeypatch.setattr(
        main,
        "local_model",
        lambda: stub(decide("decline", 0), AIMessage(content="Done.")),
    )
    command.main(["--provider", "local", "--benchmark", "CLM-1001"])
    output = capsys.readouterr().out
    assert "Decided 1/1" in output
    assert "Recording a decision" in output
    assert "s/claim" in output
    assert client.get(CLAIM).json()["state"] == "waiting"


@pytest.mark.parametrize("args", [["--provider", "unknown"], ["--benchmark"]])
def test_invalid_options(args):
    with pytest.raises(SystemExit) as error:
        command.main(args)
    assert error.value.code == 2


def test_repeated_reads_release_claim(client):
    replies = [
        call(name) for _ in range(4) for name in ("read_claim", "read_policy_wording")
    ]
    for index, reply in enumerate(replies):
        reply.tool_calls[0]["id"] = str(index)
    result = main.run("CLM-1001", "loop", stub(*replies))
    assert result["state"] == "waiting"
    assert "Repeated reads" in titles(client)


def test_step_limit_continues_queue(client, monkeypatch, capsys):
    monkeypatch.setattr(main, "MAX_STEPS", 3)
    models = iter(
        [
            stub(*[call("read_claim") for _ in range(5)]),
            stub(AIMessage(content="Done.")),
        ]
    )
    monkeypatch.setattr(main, "local_model", lambda: next(models))
    original_get = main.get
    monkeypatch.setattr(
        main,
        "get",
        lambda path: (
            original_get(path)[:2] if path == "/api/claims" else original_get(path)
        ),
    )
    command.main(["--provider", "local"])
    assert "Step limit reached" in titles(client)
    assert client.get(CLAIM).json()["state"] == "waiting"
    assert "CLM-1002" in capsys.readouterr().out
