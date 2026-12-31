import Link from "next/link";
import { ArrowRight, Compass, Sparkles } from "lucide-react";
import { getWorkspaceContext } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/env";
import { HorizonBannerArt } from "@/components/ui/horizon-banner";
import { LandingShowcase } from "@/components/landing/landing-showcase";

export default async function HomePage() {
  const ctx = await getWorkspaceContext();
  const configured = isSupabaseConfigured();

  return (
    <div className="relative min-h-screen overflow-hidden lime-obsidian-canvas text-[#f3f5f0]">
      <div className="pointer-events-none fixed inset-0 lime-grid" aria-hidden="true" />

      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#c7f042] text-[#0c0e09] shadow-[0_6px_20px_-6px_rgba(199,240,66,0.65)]">
            <Compass className="h-5 w-5" />
          </div>
          <span className="font-display text-base font-semibold tracking-tight text-[#f3f5f0]">
            LifeOS 2027
          </span>
        </div>
        <div className="flex items-center gap-2">
          {ctx ? (
            <Link
              href="/dashboard"
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#c7f042] px-4 text-xs font-semibold text-[#0c0e09] hover:bg-[#d4f760]"
            >
              Open Dashboard <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="inline-flex h-9 items-center rounded-full px-3.5 text-sm text-[#c6cec2] transition-colors hover:bg-[#1c201b] hover:text-[#f8faf7]"
              >
                Sign in
              </Link>
              <Link
                href={configured ? "/signup" : "/dashboard"}
                className="inline-flex h-9 items-center rounded-full bg-[#c7f042] px-4 text-xs font-semibold text-[#0c0e09] hover:bg-[#d4f760]"
              >
                {configured ? "Create workspace" : "Preview app shell"}
              </Link>
            </>
          )}
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl px-6 pb-20 pt-6 sm:pt-10">
        {/* Bold Editorial Hero with Live Horizon Phone Preview */}
        <div className="mb-14 grid items-center gap-10 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7 animate-solar-rise">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#c7f042] px-3.5 py-1 text-[11px] font-bold text-[#0c0e09]">
              <Sparkles className="h-3.5 w-3.5" /> AI-Powered LifeOS · 2027
            </span>
            <h1 className="font-display text-4xl font-bold uppercase leading-[1.02] tracking-tight text-[#f8faf7] sm:text-6xl">
              Your 2027 Planner{" "}
              <span className="text-[#c7f042]">Built With AI</span>
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-[#9da698] sm:text-base">
              A private, multi-tenant operating system for goals, habits, hydration,
              sleep, focus, savings, and Voice-First AI capture that organizes your
              whole day after you confirm.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href={ctx ? "/dashboard" : configured ? "/signup" : "/dashboard"}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-[#c7f042] px-6 text-sm font-semibold text-[#0c0e09] shadow-[0_10px_28px_-10px_rgba(199,240,66,0.6)] transition-all hover:bg-[#d4f760]"
              >
                {ctx ? "Go to Dashboard" : "Get started free"}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex h-11 items-center rounded-full border border-white/18 bg-transparent px-6 text-sm font-medium text-[#f3f5f0] transition-colors hover:border-[#c7f042]/50 hover:bg-[#1a1e19]"
              >
                Sign in
              </Link>
            </div>
            <p className="text-xs text-[#747d70]">
              Private RLS-protected workspace. Manual mode works even without AI.
            </p>
          </div>

          {/* Floating Hero Horizon Device Card */}
          <div className="lg:col-span-5 flex justify-center">
            <div className="w-full max-w-sm rounded-[2rem] border border-white/12 bg-[#141614] p-3.5 shadow-[0_30px_70px_-24px_rgba(199,240,66,0.28)]">
              <div className="mb-3 flex items-center justify-between px-2 pt-1 text-[11px] font-medium text-[#9da698]">
                <span className="text-[#f3f5f0] font-semibold">LifeOS 2027</span>
                <span className="rounded-full bg-[#c7f042] px-2.5 py-0.5 text-[10px] font-semibold text-[#0c0e09]">
                  Today
                </span>
              </div>
              <div className="relative overflow-hidden rounded-2xl border border-[#c7f042]/20">
                <HorizonBannerArt mood="good" className="h-56 w-full" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0d0f0c]/92 via-[#0d0f0c]/20 to-transparent p-4 flex flex-col justify-end">
                  <p className="text-[11px] text-[#d8f778]">Rise and shine</p>
                  <p className="font-display text-2xl font-bold leading-tight text-[#f8faf7]">
                    2027 is my year
                  </p>
                  <p className="mt-1 text-[11px] text-[#cfd8c9]">
                    Voice AI ready · 4 focus blocks planned
                  </p>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between rounded-xl border border-white/8 bg-[#1b1f1a] px-3.5 py-3">
                <div>
                  <p className="text-[10px] text-[#9da698]">Next AI suggestion</p>
                  <p className="text-xs font-medium text-[#f3f5f0]">
                    Ship 2027 roadmap milestones
                  </p>
                </div>
                <span className="rounded-full bg-[#c7f042] px-3 py-1 text-[10px] font-bold text-[#0c0e09]">
                  Confirm
                </span>
              </div>
            </div>
          </div>
        </div>

        <LandingShowcase />
      </main>
    </div>
  );
}
