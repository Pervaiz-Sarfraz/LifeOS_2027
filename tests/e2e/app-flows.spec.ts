import { test, expect, type Page } from "@playwright/test";

const emailA = process.env.TEST_USER_A_EMAIL;
const passwordA = process.env.TEST_USER_A_PASSWORD;
const canRunAuthE2E = Boolean(emailA && passwordA);

const NAV_DESTINATIONS = [
  { label: "Dashboard", path: "/dashboard", heading: /Good day/i },
  { label: "My Day", path: "/my-day", heading: /My Day/i },
  { label: "Goals", path: "/goals", heading: /Goals & Milestones/i },
  { label: "Tasks", path: "/tasks", heading: /^Tasks$/i },
  { label: "Habits", path: "/habits", heading: /^Habits$/i },
  { label: "Focus Room", path: "/focus", heading: /Focus Room/i },
  { label: "Journal", path: "/journal", heading: /Journal & Daily Reflection/i },
  { label: "AI Tracker", path: "/ai-tracker", heading: /AI Tracker/i },
  { label: "Vision Board", path: "/vision-board", heading: /Vision Board/i },
  { label: "Finance", path: "/finance", heading: /^Finance$/i },
  { label: "Calendar", path: "/calendar", heading: /^Calendar$/i },
  { label: "Analytics", path: "/analytics", heading: /^Analytics$/i },
  { label: "Reviews", path: "/reviews", heading: /^Reviews$/i },
  { label: "Settings", path: "/settings", heading: /^Settings$/i },
];

async function loginAsTestUser(page: Page) {
  await page.goto("/login");
  await page.getByLabel(/email/i).fill(emailA!);
  await page.getByLabel(/password/i).fill(passwordA!);
  await page.getByRole("button", { name: /sign in/i }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });
}

test.describe("Authenticated LifeOS 2027 E2E Flows", () => {
  test.skip(!canRunAuthE2E, "TEST_USER_A_EMAIL / TEST_USER_A_PASSWORD not configured");

  test("login, desktop sidebar navigation (14 routes), dashboard metrics, and logout", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await loginAsTestUser(page);

    // Dashboard metrics render
    await expect(page.getByText("Tasks completed", { exact: true })).toBeVisible();
    await expect(page.getByText("Habits today", { exact: true })).toBeVisible();
    await expect(page.getByText("Focus time today", { exact: true })).toBeVisible();
    await expect(page.getByText("Active goals", { exact: true })).toBeVisible();

    // Navigate through all 14 sidebar destinations
    const sidebar = page.locator("aside nav[aria-label='Main Navigation']");
    for (const dest of NAV_DESTINATIONS) {
      await sidebar.getByRole("link", { name: dest.label, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`${dest.path}$`));
      await expect(page.getByRole("heading", { name: dest.heading }).first()).toBeVisible();
    }

    // Verify onboarding route renders cleanly when authenticated
    await page.goto("/onboarding");
    await expect(page.getByText("Welcome to LifeOS 2027")).toBeVisible();

    // Verify Calendar honest Google OAuth status
    await page.goto("/calendar");
    await expect(page.getByText(/Google Calendar Integration/i)).toBeVisible();

    // Verify Settings export link exists
    await page.goto("/settings");
    await expect(page.getByRole("link", { name: /Export Workspace JSON/i })).toBeVisible();

    // Logout flow
    await page.getByRole("button", { name: /sign out/i }).first().click();
    await expect(page).toHaveURL(/\/login/);

    expect(errors).toEqual([]);
  });

  test("mobile viewport navigation drawer and bottom tabs work without horizontal overflow", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await loginAsTestUser(page);

    // Bottom navigation is visible
    const bottomNav = page.locator("nav[aria-label='Mobile Navigation']");
    await expect(bottomNav).toBeVisible();

    // Open mobile slide-over drawer
    await page.getByRole("button", { name: /open menu/i }).click();
    await expect(page.getByRole("button", { name: /close menu/i })).toBeVisible();
    await page.getByRole("button", { name: /close menu/i }).click();

    // Navigate using bottom tab
    await bottomNav.getByRole("link", { name: "Tasks" }).click();
    await expect(page).toHaveURL(/\/tasks/);

    // Check no horizontal overflow
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    expect(overflow).toBe(false);
  });

  test("Tasks CRUD: create, persist on reload, complete, reopen, and archive cleanup", async ({
    page,
  }) => {
    const title = `E2E Task ${Date.now()}`;
    await loginAsTestUser(page);
    await page.goto("/tasks");

    // Create
    await page.getByRole("button", { name: /add task/i }).click();
    await page.locator("#task-title").fill(title);
    await page.getByRole("button", { name: /save task/i }).click();
    await expect(page.getByText(title)).toBeVisible();

    // Persist after reload
    await page.reload();
    await expect(page.getByText(title)).toBeVisible();

    // Complete task
    const taskRow = page.locator("div.rounded-xl").filter({ hasText: title }).first();
    await taskRow.getByRole("button", { name: /complete task/i }).click();
    await page.getByRole("button", { name: "Completed", exact: true }).click();
    await expect(page.getByText(title)).toBeVisible();

    // Reopen task
    const completedRow = page.locator("div.rounded-xl").filter({ hasText: title }).first();
    await completedRow.getByRole("button", { name: /reopen task/i }).click();

    // Archive cleanup (allow remote Supabase roundtrip + Next.js revalidatePath)
    await page.getByRole("button", { name: "All", exact: true }).click();
    const cleanupRow = page.locator("div.rounded-xl").filter({ hasText: title }).first();
    await cleanupRow.getByRole("button", { name: /archive task/i }).click();
    await expect(page.getByText(title)).toHaveCount(0, { timeout: 20_000 });
  });

  test("Goals & Milestones CRUD: create, add milestone, toggle progress, reload, archive cleanup", async ({
    page,
  }) => {
    const goalTitle = `E2E Goal ${Date.now()}`;
    const milestoneTitle = `E2E Milestone ${Date.now()}`;
    await loginAsTestUser(page);
    await page.goto("/goals");

    await page.getByRole("button", { name: /new goal/i }).click();
    await page.locator("#goal-title").fill(goalTitle);
    await page.getByRole("button", { name: /save goal/i }).click();
    await expect(page.getByText(goalTitle)).toBeVisible();

    const goalCard = page.locator("div.rounded-xl").filter({ hasText: goalTitle }).first();

    // Ensure milestones section is expanded
    const addMilestoneInput = goalCard.getByPlaceholder("Add a milestone...");
    if (!(await addMilestoneInput.isVisible())) {
      await goalCard.getByRole("button", { name: /toggle milestones/i }).click();
    }
    await addMilestoneInput.fill(milestoneTitle);
    await goalCard.getByRole("button", { name: "Add", exact: true }).click();
    await expect(goalCard.getByText(milestoneTitle)).toBeVisible();

    // Toggle milestone complete -> progress should become 100%
    await goalCard.getByRole("button", { name: milestoneTitle }).click();
    await expect(goalCard.getByText("100%")).toBeVisible();

    // Reload persistence
    await page.reload();
    await expect(page.getByText(goalTitle)).toBeVisible();

    // Archive cleanup
    const reloadCard = page.locator("div.rounded-xl").filter({ hasText: goalTitle }).first();
    await reloadCard.getByRole("button", { name: /archive goal/i }).click();
    await expect(page.getByText(goalTitle)).toHaveCount(0);
  });

  test("Habits CRUD: create, check off today, verify streak, reload, archive cleanup", async ({
    page,
  }) => {
    const habitTitle = `E2E Habit ${Date.now()}`;
    await loginAsTestUser(page);
    await page.goto("/habits");

    await page.getByRole("button", { name: /new habit/i }).click();
    await page.locator("#habit-title").fill(habitTitle);
    await page.getByRole("button", { name: /save habit/i }).click();
    await expect(page.getByText(habitTitle)).toBeVisible();

    const card = page.locator("div.rounded-xl").filter({ hasText: habitTitle }).first();
    await card.getByRole("button", { name: /mark complete/i }).click();
    await expect(card.getByText("1d")).toBeVisible();

    await page.reload();
    const reloadCard = page.locator("div.rounded-xl").filter({ hasText: habitTitle }).first();
    await expect(reloadCard).toBeVisible();
    await expect(reloadCard.getByText("1d")).toBeVisible();

    // Archive cleanup
    await reloadCard.getByRole("button", { name: /archive habit/i }).click();
    await expect(page.getByText(habitTitle)).toHaveCount(0);
  });

  test("My Day activity: log, persist on reload, and delete cleanup", async ({ page }) => {
    const actTitle = `E2E Activity ${Date.now()}`;
    await loginAsTestUser(page);
    await page.goto("/my-day");

    await page.getByRole("button", { name: /log activity/i }).click();
    await page.locator("#act-title").fill(actTitle);
    await page.locator("#act-duration").fill("45");
    await page.getByRole("button", { name: /save activity/i }).click();
    await expect(page.getByText(actTitle)).toBeVisible();

    await page.reload();
    await expect(page.getByText(actTitle)).toBeVisible();

    const card = page.locator("div.rounded-xl").filter({ hasText: actTitle }).first();
    await card.getByRole("button", { name: /delete activity/i }).click();
    await expect(page.getByText(actTitle)).toHaveCount(0);
  });

  test("Journal: create private entry, persist on reload, and delete cleanup", async ({
    page,
  }) => {
    const entryTitle = `E2E Journal ${Date.now()}`;
    await loginAsTestUser(page);
    await page.goto("/journal");

    await page.getByRole("button", { name: /new entry/i }).click();
    await page.locator("#j-title").fill(entryTitle);
    await page.locator("#j-content").fill("Automated E2E private reflection check.");
    await page.getByRole("button", { name: /save entry/i }).click();
    await expect(page.getByText(entryTitle)).toBeVisible();

    await page.reload();
    await expect(page.getByText(entryTitle)).toBeVisible();

    const card = page.locator("div.rounded-xl").filter({ hasText: entryTitle }).first();
    await card.getByRole("button", { name: /delete entry/i }).click();
    await expect(page.getByText(entryTitle)).toHaveCount(0);
  });

  test("Focus Room: start, pause, resume, interruption, and finish session", async ({
    page,
  }) => {
    await loginAsTestUser(page);
    await page.goto("/focus");

    // If a previous interrupted run left an active session, finish it first so Start Focus is available
    const finishBtn = page.getByRole("button", { name: /finish & save/i });
    if (await finishBtn.isVisible({ timeout: 2_000 }).catch(() => false)) {
      await finishBtn.click();
      await expect(page.getByText("READY")).toBeVisible();
    }

    const note = `E2E Focus ${Date.now()}`;
    await page.locator("#focus-notes").fill(note);
    await page.getByRole("button", { name: /start focus/i }).click();
    await expect(page.getByText("RUNNING")).toBeVisible();

    await page.getByRole("button", { name: /pause/i }).click();
    await expect(page.getByText("PAUSED")).toBeVisible();

    await page.getByRole("button", { name: /resume/i }).click();
    await expect(page.getByText("RUNNING")).toBeVisible();

    await page.getByRole("button", { name: /interruption/i }).click();
    await page.getByRole("button", { name: /finish & save/i }).click();
    await expect(page.getByText("READY")).toBeVisible();
    await expect(page.getByText(note)).toBeVisible();
  });

  test("AI Tracker manual mode produces editable draft without auto-saving", async ({
    page,
  }) => {
    await loginAsTestUser(page);
    await page.goto("/ai-tracker");

    await page
      .getByPlaceholder(/Describe what you accomplished/i)
      .fill("I studied React for two hours today.");
    await page.getByRole("button", { name: /generate draft/i }).click();

    await expect(page.getByText(/Review Editable Drafts/i)).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole("button", { name: /confirm & save all/i })).toBeVisible();
    await expect(page.getByText("120 min")).toBeVisible();

    // Remove draft without saving to keep workspace clean
    await page.getByRole("button", { name: /remove draft/i }).click();
    await expect(page.getByText(/Review Editable Drafts/i)).toHaveCount(0);
  });
});
