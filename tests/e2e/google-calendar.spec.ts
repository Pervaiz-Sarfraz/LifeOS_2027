import { test, expect } from "@playwright/test";

test.describe("Google Calendar OAuth Route Guards", () => {
  test("unauthenticated requests to Google Calendar API routes are rejected", async ({
    request,
  }) => {
    const connectRes = await request.get("/api/calendar/google/connect");
    expect(connectRes.status()).toBe(401);

    const disconnectRes = await request.post("/api/calendar/google/disconnect");
    expect(disconnectRes.status()).toBe(401);

    const syncRes = await request.post("/api/calendar/google/sync");
    expect(syncRes.status()).toBe(401);

    const calsRes = await request.get("/api/calendar/google/calendars");
    expect(calsRes.status()).toBe(401);

    const patchRes = await request.patch("/api/calendar/google/calendars", {
      data: { calendar_id: "primary" },
    });
    expect(patchRes.status()).toBe(401);
  });
});
