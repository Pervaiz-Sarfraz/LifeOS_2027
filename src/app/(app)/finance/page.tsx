import { PageHeader, SupabaseSetupBanner } from "@/components/ui/empty-state";
import { requirePageWorkspaceContext } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getLocalDateString } from "@/lib/date-utils";
import { FinanceClient } from "./finance-client";
import type { FinanceEntry, FinancialGoal } from "@/types/database";

export const metadata = { title: "Finance" };

export default async function FinancePage() {
  const ctx = await requirePageWorkspaceContext();
  if (!ctx) {
    return (
      <div>
        <PageHeader title="Finance" description="Manual savings goals, income, and expense tracking." />
        <SupabaseSetupBanner moduleName="Finance" />
      </div>
    );
  }
  const supabase = await createClient();
  const todayStr = getLocalDateString(new Date(), ctx.timezone);
  const [{ data: goals }, { data: income }, { data: expenses }] = supabase
    ? await Promise.all([
        supabase.from("financial_goals").select("*").eq("workspace_id", ctx.workspaceId).is("archived_at", null).order("created_at", { ascending: false }),
        supabase.from("income_entries").select("*").eq("workspace_id", ctx.workspaceId).order("entry_date", { ascending: false }).limit(50),
        supabase.from("expense_entries").select("*").eq("workspace_id", ctx.workspaceId).order("entry_date", { ascending: false }).limit(50),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }];

  return (
    <div>
      <PageHeader title="Finance" description="Private manual ledger — no banking credentials required." />
      <FinanceClient
        goals={(goals ?? []) as FinancialGoal[]}
        income={(income ?? []) as FinanceEntry[]}
        expenses={(expenses ?? []) as FinanceEntry[]}
        todayStr={todayStr}
      />
    </div>
  );
}
