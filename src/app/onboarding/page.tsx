import Link from "next/link";
import { Compass, ArrowRight, CheckCircle2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { requirePageWorkspaceContext } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { SupabaseSetupBanner } from "@/components/ui/empty-state";

export default async function OnboardingPage() {
  const ctx = await requirePageWorkspaceContext();

  async function completeOnboarding() {
    "use server";
    const supabase = await createClient();
    const sessionCtx = await requirePageWorkspaceContext();
    if (!supabase || !sessionCtx) return;
    await supabase
      .from("profiles")
      .update({ onboarding_completed: true })
      .eq("id", sessionCtx.userId);
    redirect("/dashboard");
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#06090f] px-4 py-12 lifeos-glow">
      <div className="w-full max-w-xl space-y-5">
        {!ctx ? (
          <SupabaseSetupBanner moduleName="Onboarding" />
        ) : null}

        <Card>
          <CardHeader className="items-center text-center">
            <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-500/40 bg-emerald-500/15 text-emerald-400">
              <Compass className="h-6 w-6" />
            </div>
            <CardTitle className="text-2xl">Welcome to LifeOS 2027</CardTitle>
            <CardDescription>
              Your private workspace is ready. You can skip setup anytime and jump straight in.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2.5 rounded-lg border border-slate-800 bg-slate-900/50 p-4 text-xs text-slate-300">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                <span>Private personal workspace created ({ctx?.workspace.name ?? "Pending Supabase"})</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                <span>8 editable life dimensions seeded automatically</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                <span>Default timezone set to {ctx?.timezone ?? "Asia/Karachi"} (editable in Settings)</span>
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:justify-between">
              <Button asChild variant="outline">
                <Link href="/goals">Create first goal</Link>
              </Button>
              {ctx ? (
                <form action={completeOnboarding}>
                  <Button type="submit" className="w-full sm:w-auto">
                    Enter Dashboard <ArrowRight className="h-4 w-4" />
                  </Button>
                </form>
              ) : (
                <Button asChild>
                  <Link href="/dashboard">
                    Enter Dashboard <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
