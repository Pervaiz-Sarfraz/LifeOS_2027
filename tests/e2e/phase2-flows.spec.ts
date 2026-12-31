import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const emailA = process.env.TEST_USER_A_EMAIL;
const passwordA = process.env.TEST_USER_A_PASSWORD;
const emailB = process.env.TEST_USER_B_EMAIL;
const passwordB = process.env.TEST_USER_B_PASSWORD;

const canRunPhase2 = Boolean(supabaseUrl && supabaseAnonKey && emailA && passwordA);
const canRunCrossTenant = Boolean(canRunPhase2 && emailB && passwordB);

async function login(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel(/email/i).fill(email);
  await page.getByLabel(/password/i).fill(password);
  await page.getByRole("button", { name: /sign in/i }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });
}

function makeAnonClient(storageKey: string) {
  return createClient(supabaseUrl!, supabaseAnonKey!, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey,
    },
  });
}

async function signInCleanupClient(client: ReturnType<typeof makeAnonClient>) {
  const { error } = await client.auth.signInWithPassword({
    email: emailA!,
    password: passwordA!,
  });
  if (error) throw new Error(`Could not authenticate E2E cleanup client: ${error.message}`);
}

test.describe("Phase 2 E2E Coverage — Finance, Calendar, Vision, Reviews, Settings", () => {
  test.skip(!canRunPhase2, "Supabase URL/anon key or TEST_USER_A credentials not configured");

  test("Finance: create goal & income entry, persist, verify isolation from User B, and cleanup", async ({
    page,
  }) => {
    const goalTitle = `E2E Savings ${randomUUID()}`;
    const entryTitle = `E2E Income ${randomUUID()}`;
    const clientA = makeAnonClient("e2e-p2-finance-a");

    try {
      await login(page, emailA!, passwordA!);
      await page.goto("/finance");

      // Create financial goal
      const goalForm = page.locator("form").filter({ hasText: "Add Goal" });
      await goalForm.locator('input[name="title"]').fill(goalTitle);
      await goalForm.locator('input[name="target_amount"]').fill("50000");
      await goalForm.locator('input[name="current_amount"]').fill("10000");
      await goalForm.getByRole("button", { name: /add goal/i }).click();
      await expect(page.getByText(goalTitle)).toBeVisible();

      // Create income entry
      const entryForm = page.locator("form").filter({ hasText: "Save Entry" });
      await entryForm.locator('select[name="entry_kind"]').selectOption("income");
      await entryForm.locator('input[name="title"]').fill(entryTitle);
      await entryForm.locator('input[name="amount"]').fill("12345");
      await entryForm.getByRole("button", { name: /save entry/i }).click();
      await expect(page.getByText(entryTitle)).toBeVisible();

      // Verify persistence on reload (both summary KPI and Recent Income ledger)
      await page.reload();
      await expect(page.getByText(goalTitle)).toBeVisible();
      await expect(page.getByText(/12,345/).first()).toBeVisible();
      await expect(page.getByText(entryTitle)).toBeVisible();

      // Cross-tenant isolation check via User B
      if (canRunCrossTenant) {
        const clientB = makeAnonClient("e2e-p2-finance-b");
        const signB = await clientB.auth.signInWithPassword({
          email: emailB!,
          password: passwordB!,
        });
        expect(signB.error).toBeNull();
        const leakedGoals = await clientB
          .from("financial_goals")
          .select("id")
          .eq("title", goalTitle);
        expect(leakedGoals.data ?? []).toHaveLength(0);
        const leakedIncome = await clientB
          .from("income_entries")
          .select("id")
          .eq("title", entryTitle);
        expect(leakedIncome.data ?? []).toHaveLength(0);
      }
    } finally {
      await signInCleanupClient(clientA);
      const incomeCleanup = await clientA.from("income_entries").delete().eq("title", entryTitle);
      expect(incomeCleanup.error).toBeNull();
      const goalCleanup = await clientA.from("financial_goals").delete().eq("title", goalTitle);
      expect(goalCleanup.error).toBeNull();
    }
  });

  test("Calendar: validate start/end constraint, create local event, persist, and cleanup", async ({
    page,
  }) => {
    const eventTitle = `E2E Event ${randomUUID()}`;
    const clientA = makeAnonClient("e2e-p2-calendar-a");

    try {
      await login(page, emailA!, passwordA!);
      await page.goto("/calendar");

      // Honest Google Calendar integration status badge
      await expect(page.getByText(/Google Calendar Integration/i)).toBeVisible();
      await expect(
        page.getByText(/^(Connected|Not configured|OAuth configured|Reconnect required)$/i)
      ).toBeVisible();

      // Invalid end-before-start must show error alert
      await page.locator('input[name="title"]').fill(`${eventTitle} Invalid`);
      await page.locator('input[name="starts_at"]').fill("2027-01-10T14:00");
      await page.locator('input[name="ends_at"]').fill("2027-01-10T12:00");
      await page.getByRole("button", { name: /add event/i }).click();
      await expect(page.getByRole("alert")).toBeVisible();

      // Valid event creation
      await page.locator('input[name="title"]').fill(eventTitle);
      await page.locator('input[name="starts_at"]').fill("2027-01-10T10:00");
      await page.locator('input[name="ends_at"]').fill("2027-01-10T11:30");
      await page.getByRole("button", { name: /add event/i }).click();
      await expect(page.getByText(eventTitle)).toBeVisible();

      // Persistence on reload
      await page.reload();
      await expect(page.getByText(eventTitle)).toBeVisible();
    } finally {
      await signInCleanupClient(clientA);
      const cleanup = await clientA.from("calendar_events").delete().eq("title", eventTitle);
      expect(cleanup.error).toBeNull();
    }
  });

  test("Vision Board: create item, persist on reload, and archive cleanup", async ({
    page,
  }) => {
    const title = `E2E Vision ${randomUUID()}`;
    const clientA = makeAnonClient(`e2e-p2-vision-${randomUUID()}`);

    try {
      await login(page, emailA!, passwordA!);
      await page.goto("/vision-board");

      await page.getByRole("button", { name: /add vision item/i }).click();
      await page.locator("#v-title").fill(title);
      await page.locator("#v-desc").fill("Build reliable AI systems in 2027.");
      await page.getByRole("button", { name: /save item/i }).click();
      await expect(page.getByText(title)).toBeVisible();

      await page.reload();
      await expect(page.getByText(title)).toBeVisible();

      const card = page.locator('[data-slot="card"]').filter({ hasText: title }).first();
      await card.getByRole("button", { name: /archive vision item/i }).click();
      await expect(page.getByText(title)).toHaveCount(0);
    } finally {
      await signInCleanupClient(clientA);
      const cleanup = await clientA
        .from("vision_items")
        .update({ archived_at: new Date().toISOString() })
        .eq("title", title);
      expect(cleanup.error).toBeNull();
    }
  });

  test("Reviews: create weekly review, persist on reload, and cleanup", async ({
    page,
  }) => {
    const winsText = `E2E Review Win ${randomUUID()}`;
    const clientA = makeAnonClient("e2e-p2-review-a");

    try {
      await login(page, emailA!, passwordA!);
      await page.goto("/reviews");

      await page.locator('textarea[name="wins"]').fill(winsText);
      await page.locator('textarea[name="lessons"]').fill("Keep automated tests running.");
      await page.getByRole("button", { name: /save review/i }).click();
      await expect(page.getByText(/Saved weekly review/i)).toBeVisible();

      await page.reload();
      await expect(page.getByText(winsText)).toBeVisible();
    } finally {
      await signInCleanupClient(clientA);
      const cleanup = await clientA.from("weekly_reviews").delete().eq("wins", winsText);
      expect(cleanup.error).toBeNull();
    }
  });

  test("Settings: update profile name, persist on reload, export workspace JSON, and restore", async ({
    page,
  }) => {
    const clientA = makeAnonClient("e2e-p2-settings-a");
    let originalName: string | null | undefined;
    let testUserId: string | undefined;
    const tempName = `E2E Tester ${randomUUID()}`;

    try {
      const signA = await clientA.auth.signInWithPassword({
        email: emailA!,
        password: passwordA!,
      });
      expect(signA.error).toBeNull();
      testUserId = signA.data.user?.id;
      expect(testUserId).toBeTruthy();
      const profileRes = await clientA
        .from("profiles")
        .select("display_name")
        .eq("id", testUserId!)
        .single();
      originalName = profileRes.data?.display_name ?? null;

      await login(page, emailA!, passwordA!);
      await page.goto("/settings");

      await page.locator("#s-name").fill(tempName);
      await page.getByRole("button", { name: /save settings/i }).click();
      await expect(page.getByText("Settings updated.")).toBeVisible();

      await page.reload();
      await expect(page.locator("#s-name")).toHaveValue(tempName);

      // Verify export endpoint returns authenticated JSON with no-store header
      const exportRes = await page.request.get("/api/export");
      expect(exportRes.ok()).toBeTruthy();
      expect(exportRes.headers()["content-type"]).toContain("application/json");
      expect(exportRes.headers()["cache-control"]).toContain("no-store");
      const exported = await exportRes.json();
      expect(exported.workspace?.id).toBeTruthy();
      expect(exported.data?.tasks).toBeDefined();
      expect(exported.data?.financial_goals).toBeDefined();
    } finally {
      await signInCleanupClient(clientA);
      if (originalName !== undefined && testUserId) {
        const cleanup = await clientA
          .from("profiles")
          .update({ display_name: originalName })
          .eq("id", testUserId);
        expect(cleanup.error).toBeNull();
      }
    }
  });
});
