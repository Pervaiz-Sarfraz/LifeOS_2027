import { PageHeader, SupabaseSetupBanner } from "@/components/ui/empty-state";
import { requirePageWorkspaceContext } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getConfiguredAIStatus } from "@/lib/ai";
import { AITrackerClient } from "./ai-tracker-client";
import type { Goal } from "@/types/database";

export const metadata = { title: "AI Tracker" };

export default async function AITrackerPage() {
  const ctx = await requirePageWorkspaceContext();
  if (!ctx) {
    return (
      <div>
        <PageHeader title="AI Tracker" description="Optional conversational capture with confirmation drafts." />
        <SupabaseSetupBanner moduleName="AI Tracker" />
      </div>
    );
  }

  const supabase = await createClient();
  const { data: goals } = supabase
    ? await supabase
        .from("goals")
        .select("id, title")
        .eq("workspace_id", ctx.workspaceId)
        .is("archived_at", null)
    : { data: [] };

  return (
    <div>
      <PageHeader
        title="AI Tracker"
        description="Convert natural language into validated, editable drafts before saving."
      />
      <AITrackerClient
        aiStatus={getConfiguredAIStatus()}
        goals={(goals ?? []) as Pick<Goal, "id" | "title">[]}
      />
    </div>
  );
}
