import { type APIRequestContext, expect, test } from "@playwright/test";

const BACKEND = "http://127.0.0.1:8001";

/** Plays the agent's part on a claim through the API. */
async function decide(
  request: APIRequestContext,
  claimId: string,
  decision: string,
  payout: number,
) {
  const path = `${BACKEND}/api/claims/${claimId}`;
  await request.post(`${path}/start`);
  await request.post(`${path}/steps`, {
    data: { thread_id: "e2e", title: "Reading the claim", detail: "" },
  });
  const data = {
    decision,
    payout,
    reasons: "Reasons from the test.",
    reasons_tr: "Testin gerekçesi.",
    policy_section: "7. Emergency Medical",
  };
  const response = await request.post(`${path}/decision`, { data });
  expect(response.ok()).toBe(true);
}

test("the queue leads to a claim in full", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: /^CLM-/ })).toHaveCount(25);
  await page.getByRole("link", { name: "CLM-1001" }).click();
  await expect(page.getByRole("heading", { name: "Maya Patel" })).toBeVisible();
  await expect(page.getByText("Hotel Aurelia Fiumicino.")).toBeVisible();
  await expect(page.getByText("No decision yet.")).toBeVisible();
});

test("the instructions are read only", async ({ page }) => {
  await page.goto("/#/instructions");
  await expect(page.getByText("# UnderCover Agent")).toBeVisible();
  await expect(page.getByRole("textbox")).toHaveCount(0);
  await expect(page.getByRole("button")).toHaveCount(0);
});

test("a payout over $1,000 waits for a sign-off", async ({ page, request }) => {
  await page.goto("/#/claims/CLM-1003");
  await expect(page.getByText("No decision yet.")).toBeVisible();
  await decide(request, "CLM-1003", "approve", 3750);
  const blocked = await request.post(`${BACKEND}/api/claims/CLM-1003/payment`, {
    data: { amount: 3750 },
  });
  expect(blocked.status()).toBe(409);

  await expect(page.getByText("Reading the claim")).toBeVisible();
  await expect(page.getByText(/^Not paid/)).toBeVisible();
  await page.getByLabel("Handler").first().selectOption("Dana Whitfield");
  await page.getByRole("button", { name: "Sign off and pay" }).click();
  await expect(page.getByText(/^Paid \$3,750.00/)).toBeVisible();
  await expect(page.getByText("Signed off by Dana Whitfield")).toBeVisible();
});

test("a handler changes a decision", async ({ page, request }) => {
  await decide(request, "CLM-1002", "refer", 0);
  await page.goto("/#/claims/CLM-1002");
  await page.getByText("Change decision").click();
  await page.getByLabel("Handler").selectOption("Priya Raman");
  await page.getByLabel("Payout in US dollars").fill("150.50");
  await page.getByLabel("Reason").fill("The missing receipt arrived.");
  await page.getByRole("button", { name: "Save the change" }).click();
  await expect(page.getByText(/^Paid \$150.50/)).toBeVisible();
  await expect(page.getByText("The missing receipt arrived.")).toBeVisible();
  await expect(page.getByText("Reasons from the test.")).toBeVisible();
});

test("the dashboard stays in Turkish once chosen", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Language").selectOption("Türkçe");
  await expect(
    page.getByRole("heading", { name: "Talep kuyruğu" }),
  ).toBeVisible();
  await page.reload();
  await page.getByRole("link", { name: "CLM-1001" }).click();
  await expect(page.getByRole("heading", { name: "Ne oldu" })).toBeVisible();
});
