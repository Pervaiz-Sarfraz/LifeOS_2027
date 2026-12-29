import { describe, it, expect } from "vitest";
import { createClient } from "@supabase/supabase-js";

/**
 * Real Two-User Cross-Tenant RLS Isolation Test Suite
 *
 * Runs against an actual RLS-enabled Supabase database when these env vars exist:
 *   NEXT_PUBLIC_SUPABASE_URL
 *   NEXT_PUBLIC_SUPABASE_ANON_KEY
 *   TEST_USER_A_EMAIL / TEST_USER_A_PASSWORD
 *   TEST_USER_B_EMAIL / TEST_USER_B_PASSWORD
 *
 * Without live credentials, the suite skips cleanly and documents how to run it.
 */
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const emailA = process.env.TEST_USER_A_EMAIL;
const passwordA = process.env.TEST_USER_A_PASSWORD;
const emailB = process.env.TEST_USER_B_EMAIL;
const passwordB = process.env.TEST_USER_B_PASSWORD;

const canRunLive = Boolean(url && anonKey && emailA && passwordA && emailB && passwordB);

describe.skipIf(!canRunLive)("Supabase RLS Cross-Tenant Isolation", () => {
  it("prevents User A from reading, inserting, updating, or linking User B records", async () => {
    const clientA = createClient(url!, anonKey!, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
        storageKey: "rls-test-user-a",
      },
    });

    const clientB = createClient(url!, anonKey!, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
        storageKey: "rls-test-user-b",
      },
    });

    const anonClient = createClient(url!, anonKey!, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
        storageKey: "rls-test-anonymous",
      },
    });
    // 1. Unauthenticated client cannot read private goals
    const unauthGoals = await anonClient.from("goals").select("*");
    expect(unauthGoals.data ?? []).toHaveLength(0);

    // 2. Sign in User A and User B
    const signA = await clientA.auth.signInWithPassword({ email: emailA!, password: passwordA! });
    const signB = await clientB.auth.signInWithPassword({ email: emailB!, password: passwordB! });
    expect(signA.error).toBeNull();
    expect(signB.error).toBeNull();

    // 3. Resolve workspaces
    const wsA = await clientA.from("workspace_members").select("workspace_id").limit(1).single();
    const wsB = await clientB.from("workspace_members").select("workspace_id").limit(1).single();
    expect(wsA.data?.workspace_id).toBeTruthy();
    expect(wsB.data?.workspace_id).toBeTruthy();
    expect(wsA.data?.workspace_id).not.toBe(wsB.data?.workspace_id);

    // 4. User B creates a private goal and journal entry
    const goalB = await clientB
      .from("goals")
      .insert({ workspace_id: wsB.data!.workspace_id, title: "User B Private Goal" })
      .select("id")
      .single();
    expect(goalB.error).toBeNull();

    const journalB = await clientB
      .from("journal_entries")
      .insert({ workspace_id: wsB.data!.workspace_id, content: "Secret B journal", entry_date: "2026-12-29" })
      .select("id")
      .single();
    expect(journalB.error).toBeNull();

    // 5. User A cannot SELECT User B's goal by UUID
    const readGoalB = await clientA.from("goals").select("*").eq("id", goalB.data!.id);
    expect(readGoalB.data ?? []).toHaveLength(0);

    // 6. User A cannot SELECT User B's journal entry
    const readJournalB = await clientA.from("journal_entries").select("*").eq("id", journalB.data!.id);
    expect(readJournalB.data ?? []).toHaveLength(0);

    // 7. User A cannot INSERT into User B's workspace
    const forgedInsert = await clientA
      .from("goals")
      .insert({ workspace_id: wsB.data!.workspace_id, title: "Forged Goal" });
    expect(forgedInsert.error).not.toBeNull();

    // 8. User A cannot attach a Task in Workspace A to a Goal in Workspace B (composite FK)
    const crossLink = await clientA.from("tasks").insert({
      workspace_id: wsA.data!.workspace_id,
      goal_id: goalB.data!.id,
      title: "Cross-tenant link attempt",
    });
    expect(crossLink.error).not.toBeNull();

    // 9. User A cannot UPDATE or DELETE User B's goal
    const forgedUpdate = await clientA
      .from("goals")
      .update({ title: "Hijacked" })
      .eq("id", goalB.data!.id)
      .select();
    expect(forgedUpdate.data ?? []).toHaveLength(0);
    // 10. User A cannot DELETE User B's goal
    const forgedDelete = await clientA
      .from("goals")
      .delete()
      .eq("id", goalB.data!.id)
      .select();

    expect(forgedDelete.data ?? []).toHaveLength(0);
    // Cleanup User B test rows
    await clientB.from("journal_entries").delete().eq("id", journalB.data!.id);
    await clientB.from("goals").delete().eq("id", goalB.data!.id);
  }, 15000);
});
