import { PageHeader, SupabaseSetupBanner } from "@/components/ui/empty-state";
import { requirePageWorkspaceContext } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { GoalsClient } from "./goals-client";
import type { Goal, LifeCategory, Milestone } from "@/types/database";

export const metadata = { title: "Goals" };

export default async function GoalsPage() {
  const ctx = await requirePageWorkspaceContext();
  if (!ctx) {
    return (
      <div>
        <PageHeader title="Goals & Milestones" description="Turn long-term ambitions into measurable progress." />
        <SupabaseSetupBanner moduleName="Goals" />
      </div>
    );
  }

  const supabase = await createClient();
  const [{ data: goals }, { data: milestones }, { data: categories }] = supabase
    ? await Promise.all([
        supabase
          .from("goals")
          .select("*")
          .eq("workspace_id", ctx.workspaceId)
          .is("archived_at", null)
          .order("created_at", { ascending: false }),
        supabase
          .from("milestones")
          .select("*")
          .eq("workspace_id", ctx.workspaceId)
          .order("sort_order", { ascending: true }),
        supabase
          .from("life_categories")
          .select("*")
          .eq("workspace_id", ctx.workspaceId)
          .is("archived_at", null)
          .order("sort_order", { ascending: true }),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }];

  return (
    <div>
      <PageHeader
        title="Goals & Milestones"
        description="Track goals by milestones, numeric target, or manual percentage."
      />
      <GoalsClient
        initialGoals={(goals ?? []) as Goal[]}
        initialMilestones={(milestones ?? []) as Milestone[]}
        categories={(categories ?? []) as LifeCategory[]}
      />
    </div>
  );
}
