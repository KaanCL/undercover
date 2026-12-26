import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { App } from "./App";
import { approval, paid, waiting } from "./samples.test-data";

function show(hash: string, replies: Record<string, unknown>) {
  window.location.hash = hash;
  vi.stubGlobal(
    "fetch",
    vi.fn((path: string) =>
      Promise.resolve(Response.json(replies[path] ?? [])),
    ),
  );
  render(<App />);
}

const CLAIM = "/api/claims/CLM-1001";
const handlers = [{ handler_id: "HND-01", name: "Dana Whitfield" }];
const overLimit = {
  ...paid,
  state: "waiting_for_sign_off",
  paid_amount: null,
  paid_at: null,
};

function fill(name: string, value: string) {
  fireEvent.change(screen.getByLabelText(name), { target: { value } });
}

function sent(path: string): unknown {
  const call = vi.mocked(fetch).mock.calls.find(([url]) => url === path);
  return JSON.parse(call?.[1]?.body as string);
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  localStorage.clear();
  vi.unstubAllGlobals();
});

it("shows the queue with where each claim stands", async () => {
  show("#/", { "/api/claims": [paid, { ...waiting, claim_id: "CLM-1002" }] });
  expect(await screen.findByText("CLM-1001")).toBeDefined();
  expect(screen.getByRole("row", { name: /CLM-1001.*Approve/ })).toBeDefined();
  expect(screen.getByRole("row", { name: /CLM-1002.*Waiting/ })).toBeDefined();
});

it("shows a claim with no decision yet", async () => {
  show("#/claims/CLM-1001", { "/api/claims/CLM-1001": waiting });
  expect(await screen.findByText("No decision yet.")).toBeDefined();
  expect(screen.getByText("My flight home was canceled.")).toBeDefined();
  expect(screen.getByText("Total: $420.00")).toBeDefined();
  expect(screen.getByText("No earlier claims.")).toBeDefined();
});

it("shows a paid claim with its reasons", async () => {
  show("#/claims/CLM-1001", { "/api/claims/CLM-1001": paid });
  expect(await screen.findByText("The delay is covered.")).toBeDefined();
  expect(screen.getByText(/3. Trip Delay/)).toBeDefined();
  expect(screen.getByText(/Paid \$420.00/)).toBeDefined();
});

it("shows the instructions read only", async () => {
  show("#/instructions", {
    "/api/instructions": { text: "Decide the claim." },
  });
  expect(await screen.findByText("Decide the claim.")).toBeDefined();
  expect(screen.queryByRole("textbox")).toBeNull();
  expect(screen.queryByRole("button")).toBeNull();
});

it("says when the backend is down", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
  render(<App />);
  expect((await screen.findByRole("alert")).textContent).toContain("offline");
});

it("shows new steps as the agent works", async () => {
  vi.useFakeTimers();
  const steps = [
    { title: "Reading the claim", detail: "", created_at: approval.decided_at },
  ];
  show("#/claims/CLM-1001", { [CLAIM]: waiting, [`${CLAIM}/steps`]: steps });
  await act(() => vi.advanceTimersByTimeAsync(100));
  expect(screen.getByText("Reading the claim")).toBeDefined();
  steps.push({ ...steps[0], title: "Finished", detail: "Approved." });
  expect(screen.queryByText("Finished")).toBeNull();
  await act(() => vi.advanceTimersByTimeAsync(2000));
  expect(screen.getByText("Finished")).toBeDefined();
});

it("signs off a claim over the limit", async () => {
  show("#/claims/CLM-1001", { [CLAIM]: overLimit, "/api/handlers": handlers });
  await screen.findAllByRole("option", { name: "Dana Whitfield" });
  fireEvent.change(screen.getAllByLabelText("Handler")[0], {
    target: { value: "HND-01" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Sign off and pay" }));
  expect(sent(`${CLAIM}/sign-off`)).toEqual({ handler_id: "HND-01" });
});

it("changes a decision", async () => {
  const referral = { ...approval, decision: "refer", payout: 0 };
  const referred = { ...overLimit, state: "decided", decision: referral };
  show("#/claims/CLM-1001", { [CLAIM]: referred, "/api/handlers": handlers });
  await screen.findAllByRole("option", { name: "Dana Whitfield" });
  expect(screen.queryByText("Sign off and pay")).toBeNull();
  fill("Handler", "HND-01");
  fill("New decision", "decline");
  expect(screen.queryByLabelText("Payout in US dollars")).toBeNull();
  fill("New decision", "approve");
  fill("Payout in US dollars", "250.5");
  fill("Reason", "The receipt arrived.");
  fireEvent.click(screen.getByText("Save the change"));
  expect(sent(`${CLAIM}/change-decision`)).toEqual({
    handler_id: "HND-01",
    decision: "approve",
    payout: 250.5,
    reasons: "The receipt arrived.",
    policy_section: "3. Trip Delay",
  });
});

it("shows both decisions after a change, and no review once paid", async () => {
  const declined = {
    ...approval,
    decision: "decline",
    payout: 0,
    reasons: "Not covered.",
  };
  const changed = {
    ...paid,
    decisions: [declined, approval],
    signed_off_by: "Dana Whitfield",
  };
  show("#/claims/CLM-1001", { [CLAIM]: changed });
  expect(await screen.findByText("Earlier decision")).toBeDefined();
  expect(screen.getByText("Not covered.")).toBeDefined();
  expect(screen.getByText("Signed off by Dana Whitfield")).toBeDefined();
  expect(screen.queryByText("Your review")).toBeNull();
});

it("shows why the backend refused", async () => {
  show("#/claims/CLM-1001", { [CLAIM]: overLimit, "/api/handlers": handlers });
  await screen.findAllByRole("option", { name: "Dana Whitfield" });
  vi.mocked(fetch).mockResolvedValue(
    Response.json({ detail: "CLM-1001 is already paid." }, { status: 409 }),
  );
  const [select] = screen.getAllByLabelText("Handler");
  fireEvent.change(select, { target: { value: "HND-01" } });
  fireEvent.click(screen.getByRole("button", { name: "Sign off and pay" }));
  expect((await screen.findByRole("alert")).textContent).toContain(
    "already paid",
  );
});

it("switches to Turkish and remembers it", async () => {
  show("#/claims/CLM-1001", { [CLAIM]: overLimit });
  await screen.findByText("What happened");
  fill("Language", "tr");
  expect(screen.getByText("Ne oldu")).toBeDefined();
  expect(screen.getByText("Gecikme teminat kapsamında.")).toBeDefined();
  expect(screen.getByText("Onay bekliyor")).toBeDefined();
  expect(screen.getByText(/Seyahat gecikmesi/)).toBeDefined();
  expect(screen.getByText(/^\$420,00 tutarındaki/)).toBeDefined();
  expect(document.documentElement.lang).toBe("tr");

  cleanup();
  show("#/", { "/api/claims": [paid] });
  expect(await screen.findByText("Talep kuyruğu")).toBeDefined();
});
