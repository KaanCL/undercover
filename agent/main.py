"""The UnderCover Agent."""

import os
from typing import Any, Literal

import httpx
from dotenv import load_dotenv
from langchain.agents import create_agent
from langchain_core.language_models import BaseChatModel
from langchain_core.messages import AIMessage, BaseMessage
from langchain_core.tools import BaseTool, tool
from langchain_openai import ChatOpenAI
from langgraph.errors import GraphRecursionError
from pydantic import SecretStr

load_dotenv(override=True)

BACKEND_URL = "http://localhost:8000"
OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1"
OLLAMA_BASE_URL = "http://localhost:11434/v1"
DEFAULT_MODEL = "openai/gpt-6-luna"
LOCAL_MODEL = "qwen3.5:2b"
MAX_STEPS = 40
MAX_READ_ROUNDS = 6
# Enough waiting to outlast a limit on requests per minute.
MAX_RETRIES = 10
REFUSED = "Refused: "


def backend() -> httpx.Client:
    """Return a client for the UnderCover backend."""
    return httpx.Client(base_url=BACKEND_URL, timeout=10)


def get(path: str) -> Any:
    """Read from the backend."""
    with backend() as client:
        response = client.get(path)
    response.raise_for_status()
    return response.json()


def post(path: str, body: dict[str, Any] | None = None) -> Any:
    """Send an action to the backend."""
    with backend() as client:
        response = client.post(path, json=body)
    response.raise_for_status()
    return response.json()


def attempt(path: str, body: dict[str, Any]) -> str:
    """Try an action for the agent and tell it the result, or why it was refused."""
    with backend() as client:
        response = client.post(path, json=body)
    if response.is_client_error:
        return f"{REFUSED}{response.json()['detail']}"
    response.raise_for_status()
    claim = response.json()
    paid = claim["paid_amount"]
    state = claim["state"].replace("_", " ")
    return f"Done. The claim is {state} and {'paid' if paid else 'not paid'}."


def claim_tools(claim_id: str) -> list[BaseTool]:
    """Return the agent's tools, which work on this claim only."""
    path = f"/api/claims/{claim_id}"

    @tool
    def read_claim() -> dict[str, Any]:
        """Read the claim, with the policy, plan terms and the customer's history."""
        return get(path)

    @tool
    def read_policy_wording() -> str:
        """Read the policy wording in full."""
        return get("/api/policy-wording")["text"]

    @tool
    def record_decision(
        decision: Literal["approve", "decline", "refer"],
        payout: float,
        reasons: str,
        reasons_tr: str,
        policy_section: str,
    ) -> str:
        """Record your decision on the claim. You can do this once.

        Args:
            decision: approve, decline or refer.
            payout: The payout in US dollars, or 0 for a decline or a referral.
            reasons: Two or three sentences in English that explain the decision.
            reasons_tr: The same reasons in Turkish.
            policy_section: The number and name of the section you relied on.
        """
        body = {
            "decision": decision,
            "payout": payout,
            "reasons": reasons,
            "reasons_tr": reasons_tr,
            "policy_section": policy_section,
        }
        return attempt(f"{path}/decision", body)

    @tool
    def pay_claim(amount: float) -> str:
        """Pay the approved claim. The amount must equal the payout you recorded."""
        return attempt(f"{path}/payment", {"amount": amount})

    return [read_claim, read_policy_wording, record_decision, pay_claim]


def openrouter_model() -> ChatOpenAI:
    """Return the model named in MODEL_NAME or GPT-6 Luna by default."""
    name = os.getenv("MODEL_NAME")
    return ChatOpenAI(
        model=name or DEFAULT_MODEL,
        base_url=OPENROUTER_BASE_URL,
        api_key=SecretStr(os.environ["OPENROUTER_API_KEY"]),
        reasoning_effort=None if name else "low",
        max_retries=MAX_RETRIES,
    )


def local_model() -> ChatOpenAI:
    """Use Ollama locally without sending an OpenRouter key."""
    return ChatOpenAI(
        model=LOCAL_MODEL,
        base_url=OLLAMA_BASE_URL,
        api_key=SecretStr("ollama"),
        reasoning_effort="none",
    )


def describe(name: str, args: dict[str, Any]) -> tuple[str, str]:
    """Return a tool call as a step's title and detail."""
    match name:
        case "read_claim":
            return "Reading the claim", ""
        case "read_policy_wording":
            return "Reading the policy wording", ""
        case "record_decision":
            decision = str(args.get("decision")).capitalize()
            payout = float(args.get("payout", 0))
            return "Recording a decision", f"{decision}, payout ${payout:,.2f}"
        case _:
            amount = float(args.get("amount", 0))
            return "Asking to pay the claim", f"${amount:,.2f}"


def steps(message: BaseMessage) -> list[tuple[str, str]]:
    """Return the steps to show the handlers for one of the agent's messages."""
    if isinstance(message, AIMessage):
        if message.tool_calls:
            return [describe(call["name"], call["args"]) for call in message.tool_calls]
        return [("Finished", message.text)]
    if message.text.startswith(REFUSED):
        return [("Refused by the system", message.text.removeprefix(REFUSED))]
    return []


def run(
    claim_id: str, thread_id: str, llm: BaseChatModel | None = None
) -> dict[str, Any]:
    """Work one waiting claim and return it as the agent leaves it."""
    path = f"/api/claims/{claim_id}"

    def show(title: str, detail: str) -> None:
        step = {"thread_id": thread_id, "title": title, "detail": detail}
        post(f"{path}/steps", step)

    post(f"{path}/start")
    try:
        agent = create_agent(
            llm or openrouter_model(),
            tools=claim_tools(claim_id),
            system_prompt=get("/api/instructions")["text"],
        )
        updates = agent.stream(
            {"messages": [{"role": "user", "content": f"Work claim {claim_id}."}]},
            config={
                "configurable": {"thread_id": thread_id},
                "recursion_limit": MAX_STEPS,
            },
            stream_mode="updates",
        )
        read_rounds = 0
        for update in updates:
            for node in update.values():
                for message in node["messages"]:
                    for title, detail in steps(message):
                        show(title, detail)
                    if isinstance(message, AIMessage) and message.tool_calls:
                        read_rounds = (
                            read_rounds + 1
                            if all(
                                call["name"] in {"read_claim", "read_policy_wording"}
                                for call in message.tool_calls
                            )
                            else 0
                        )
            if read_rounds >= MAX_READ_ROUNDS:
                show("Repeated reads", "The agent kept requesting the same records.")
                break
    except GraphRecursionError:
        show("Step limit reached", f"Stopped after {MAX_STEPS} graph steps.")
    finally:
        if get(path)["state"] == "in_progress":
            show("Stopped without a decision", "The claim is back in the queue.")
            post(f"{path}/release")
    return get(path)
