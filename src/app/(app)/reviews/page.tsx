import { PageHeader, SupabaseSetupBanner } from "@/components/ui/empty-state";
import { requirePageWorkspaceContext } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMonthBounds, getCurrentWeekBounds } from "@/lib/date-utils";
import { ReviewsClient } from "./reviews-client";
import type { WeeklyReview } from "@/types/database";

export const metadata = { title: "Reviews" };

export default async function ReviewsPage() {
  const ctx = await requirePageWorkspaceContext();
  if (!ctx) {
    return (
      <div>
        <PageHeader title="Reviews" description="Weekly and monthly reflections." />
        <SupabaseSetupBanner moduleName="Reviews" />
      </div>
    );
  }
  const supabase = await createClient();
  const { data: reviews } = supabase
    ? await supabase.from("weekly_reviews").select("*").eq("workspace_id", ctx.workspaceId).order("period_start", { ascending: false }).limit(24)
    : { data: [] };

  return (
    <div>
      <PageHeader title="Reviews" description="Reflect on progress weekly and monthly." />
      <ReviewsClient
        reviews={(reviews ?? []) as WeeklyReview[]}
        weekBounds={getCurrentWeekBounds(ctx.timezone)}
        monthBounds={getCurrentMonthBounds(ctx.timezone)}
      />
    </div>
  );
}
