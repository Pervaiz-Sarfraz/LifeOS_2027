import { test, expect } from "@playwright/test";

test.describe("Public routes, auth guards & API security", () => {
  test("landing page loads with LifeOS 2027 branding", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("LifeOS 2027").first()).toBeVisible();
    await expect(page.getByRole("link", { name: /sign in/i }).first()).toBeVisible();
  });

  test("login and signup forms render cleanly", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByLabel(/email/i)).toBeVisible();
    await expect(page.getByLabel(/password/i)).toBeVisible();

    await page.goto("/signup");
    await expect(page.getByLabel(/display name/i)).toBeVisible();
    await expect(page.getByLabel(/timezone/i)).toBeVisible();
  });

  test("health endpoint reports honest integration state", async ({ request }) => {
    const res = await request.get("/api/health");
    expect(res.ok()).toBeTruthy();
    const body = await res.json();
    expect(body.status).toBe("ok");
    expect(body.app).toBe("LifeOS 2027");
  });

  test("PWA manifest and icon are served correctly", async ({ request }) => {
    const manifestRes = await request.get("/manifest.webmanifest");
    expect(manifestRes.ok()).toBeTruthy();
    const manifest = await manifestRes.json();
    expect(manifest.name).toContain("LifeOS");

    const iconRes = await request.get("/icons/icon.svg");
    expect(iconRes.ok()).toBeTruthy();
  });

  test("unauthenticated users are redirected from protected routes to /login", async ({
    page,
  }) => {
    const protectedPaths = ["/dashboard", "/tasks", "/goals", "/journal", "/finance", "/settings"];
    for (const target of protectedPaths) {
      await page.goto(target);
      await expect(page).toHaveURL(/\/login\?next=/);
    }
  });

  test("protected API endpoints reject unauthenticated requests with 401", async ({
    request,
  }) => {
    const extractRes = await request.post("/api/ai/extract", {
      data: { message: "I studied TypeScript for 30 minutes", mode: "auto" },
    });
    expect(extractRes.status()).toBe(401);

    const confirmRes = await request.post("/api/ai/confirm", {
      data: { drafts: [] },
    });
    expect(confirmRes.status()).toBe(401);

    const exportRes = await request.get("/api/export");
    expect(exportRes.status()).toBe(401);
  });

  test("invalid credentials display an error alert on login", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel(/email/i).fill("nonexistent-e2e@example.com");
    await page.getByLabel(/password/i).fill("WrongPassword123!");
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page.getByRole("alert")).toBeVisible();
  });

  test("signup enforces password minimum length client-side", async ({ page }) => {
    await page.goto("/signup");
    await page.getByLabel(/display name/i).fill("Short Password User");
    await page.getByLabel(/email/i).fill("shortpass@example.com");
    const pw = page.getByLabel(/password/i);
    await expect(pw).toHaveAttribute("minLength", "8");
  });
});
