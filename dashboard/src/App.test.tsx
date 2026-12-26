import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { App } from "./App";
import { paid, waiting } from "./samples.test-data";

function show(hash: string, replies: Record<string, unknown>) {
  window.location.hash = hash;
  vi.stubGlobal(
    "fetch",
    vi.fn((path: string) => Promise.resolve(Response.json(replies[path]))),
  );
  render(<App />);
}

afterEach(() => {
  cleanup();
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
