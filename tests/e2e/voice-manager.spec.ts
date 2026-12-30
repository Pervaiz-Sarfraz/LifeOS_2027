import { test, expect } from "@playwright/test";

const emailA = process.env.TEST_USER_A_EMAIL;
const passwordA = process.env.TEST_USER_A_PASSWORD;
const canRunAuth = Boolean(emailA && passwordA);

test.describe("Voice-First AI Life Manager — Auth Guards & Flows", () => {
  test("new AI endpoints reject unauthenticated requests with 401", async ({
    request,
  }) => {
    const transcribeRes = await request.post("/api/ai/transcribe");
    expect(transcribeRes.status()).toBe(401);

    const analyzeRes = await request.post("/api/ai/analyze", {
      data: { transcript: "Today I worked on LifeOS." },
    });
    expect(analyzeRes.status()).toBe(401);

    const applyRes = await request.post("/api/ai/apply", {
      data: { log_date: "2026-12-30" },
    });
    expect(applyRes.status()).toBe(401);
  });

  test("Daily Voice Manager analyzes update, allows editing dates, and rejects cleanly", async ({
    page,
  }) => {
    test.skip(!canRunAuth, "TEST_USER_A credentials not configured");

    await page.goto("/login");
    await page.getByLabel(/email/i).fill(emailA!);
    await page.getByLabel(/password/i).fill(passwordA!);
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });

    await page.goto("/ai-tracker");
    await page.getByRole("button", { name: /daily voice manager/i }).click();
    await expect(page.getByText("Voice Recording")).toBeVisible();

    await page.getByRole("button", { name: /load example update/i }).click();
    await page.getByRole("button", { name: /analyze full update/i }).click();

    await expect(page.getByText(/Daily AI Analysis & Action Review/i)).toBeVisible();
    // Verify proposed dates are editable (not static text)
    await expect(page.getByLabel("New task due date").first()).toBeVisible();
    await expect(page.getByLabel("Activity date").first()).toBeVisible();

    // Verify rejecting clears the panel without applying updates
    await page.getByRole("button", { name: /^reject$/i }).click();
    await expect(page.getByText(/Daily AI Analysis & Action Review/i)).toHaveCount(0);
  });
});
