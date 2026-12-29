import { PageHeader, SupabaseSetupBanner } from "@/components/ui/empty-state";
import { requirePageWorkspaceContext } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { VisionBoardClient } from "./vision-client";
import type { Goal, LifeCategory, VisionItem } from "@/types/database";

export const metadata = { title: "Vision Board" };

export default async function VisionBoardPage() {
  const ctx = await requirePageWorkspaceContext();
  if (!ctx) {
    return (
      <div>
        <PageHeader title="Vision Board" description="Visualise long-term aspirations linked to your goals." />
        <SupabaseSetupBanner moduleName="Vision Board" />
      </div>
    );
  }
  const supabase = await createClient();
  const [{ data: items }, { data: goals }, { data: categories }] = supabase
    ? await Promise.all([
        supabase.from("vision_items").select("*").eq("workspace_id", ctx.workspaceId).is("archived_at", null).order("sort_order"),
        supabase.from("goals").select("id, title").eq("workspace_id", ctx.workspaceId).is("archived_at", null),
        supabase.from("life_categories").select("*").eq("workspace_id", ctx.workspaceId).is("archived_at", null).order("sort_order"),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }];

  return (
    <div>
      <PageHeader title="Vision Board" description="Organise vision items by life dimension and linked goals." />
      <VisionBoardClient
        items={(items ?? []) as VisionItem[]}
        goals={(goals ?? []) as Pick<Goal, "id" | "title">[]}
        categories={(categories ?? []) as LifeCategory[]}
      />
    </div>
  );
}
