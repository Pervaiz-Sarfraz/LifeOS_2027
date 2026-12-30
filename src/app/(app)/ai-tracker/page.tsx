import { PageHeader, SupabaseSetupBanner } from "@/components/ui/empty-state";
import { requirePageWorkspaceContext } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getConfiguredAIStatus } from "@/lib/ai";
import { AITrackerClient, type ConversationHistoryItem } from "./ai-tracker-client";
import type { Goal } from "@/types/database";

export const metadata = { title: "AI Life Manager" };

export default async function AITrackerPage() {
  const ctx = await requirePageWorkspaceContext();
  if (!ctx) {
    return (
      <div>
        <PageHeader title="AI Tracker" description="Voice-first AI life manager with confirmation drafts." />
        <SupabaseSetupBanner moduleName="AI Tracker" />
      </div>
    );
  }

  const supabase = await createClient();
  const [{ data: goals }, { data: convs }, { data: msgs }] = supabase
    ? await Promise.all([
        supabase
          .from("goals")
          .select("id, title")
          .eq("workspace_id", ctx.workspaceId)
          .is("archived_at", null),
        supabase
          .from("ai_conversations")
          .select("id, title, created_at")
          .eq("workspace_id", ctx.workspaceId)
          .order("created_at", { ascending: false })
          .limit(20),
        supabase
          .from("ai_messages")
          .select("conversation_id, role, content, metadata")
          .eq("workspace_id", ctx.workspaceId)
          .order("created_at", { ascending: true })
          .limit(100),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }];

  const history: ConversationHistoryItem[] = (convs ?? []).map((c) => {
    const convMsgs = (msgs ?? []).filter((m) => m.conversation_id === c.id);
    const userMsg = convMsgs.find((m) => m.role === "user");
    const assistantMsg = convMsgs.find((m) => m.role === "assistant");
    const confirmedMsg = convMsgs.find((m) => m.role === "system");
    return {
      id: c.id,
      title: c.title,
      created_at: c.created_at,
      transcript: userMsg?.content ?? "",
      summary: assistantMsg?.content ?? "",
      status: confirmedMsg ? "confirmed" : "pending_review",
    };
  });

  return (
    <div>
      <PageHeader
        title="AI Tracker"
        description="Voice-first daily analysis, quick capture, and full conversation history."
      />
      <AITrackerClient
        aiStatus={getConfiguredAIStatus()}
        goals={(goals ?? []) as Pick<Goal, "id" | "title">[]}
        history={history}
      />
    </div>
  );
}
