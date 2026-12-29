import Link from "next/link";
import {
  ArrowRight,
  Compass,
  ShieldCheck,
  Sparkles,
  Target,
  Timer,
  Flame,
  BookOpen,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { getWorkspaceContext } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/env";

const FEATURES = [
  {
    icon: Target,
    title: "Goals & Milestones",
    desc: "Milestone, numeric, or manual progress tied to editable life dimensions.",
  },
  {
    icon: Flame,
    title: "Recurrence Habits",
    desc: "Daily or weekday habits with truthful streak calculation and preserved logs.",
  },
  {
    icon: Timer,
    title: "Focus Room",
    desc: "Server-timestamped focus sessions that survive page refreshes and restarts.",
  },
  {
    icon: Sparkles,
    title: "AI Draft Capture",
    desc: "Optional Groq AI parses natural language into editable drafts you confirm.",
  },
  {
    icon: BookOpen,
    title: "Private Journal",
    desc: "Reflections, mood, and energy excluded from AI context by default.",
  },
  {
    icon: Wallet,
    title: "Manual Finance",
    desc: "Savings jars, income, and expense tracking with zero bank connections.",
  },
];

export default async function HomePage() {
  const ctx = await getWorkspaceContext();
  const configured = isSupabaseConfigured();

  return (
    <div className="min-h-screen bg-[#06090f] text-slate-100 lifeos-glow">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-500/40 bg-emerald-500/15 text-emerald-400">
            <Compass className="h-5 w-5" />
          </div>
          <span className="text-base font-semibold tracking-tight">LifeOS 2027</span>
        </div>
        <div className="flex items-center gap-2">
          {ctx ? (
            <Button asChild>
              <Link href="/dashboard">
                Open Dashboard <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link href="/login">Sign in</Link>
              </Button>
              <Button asChild size="sm">
                <Link href={configured ? "/signup" : "/dashboard"}>
                  {configured ? "Create workspace" : "Preview app shell"}
                </Link>
              </Button>
            </>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 pb-20 pt-14 sm:pt-20">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-medium text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            Workspace-isolated PostgreSQL + Row Level Security
          </div>
          <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl">
            Your private operating system for{" "}
            <span className="bg-gradient-to-r from-emerald-400 to-teal-300 bg-clip-text text-transparent">
              2027 and beyond
            </span>
          </h1>
          <p className="mt-5 text-base leading-relaxed text-slate-400 sm:text-lg">
            Plan your days, connect actions to long-term goals, track real habits
            and focus time, journal privately, and turn natural language into
            confirmed activity records—all in one secure, zero-cost-ready app.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button asChild size="lg">
              <Link href={ctx ? "/dashboard" : configured ? "/signup" : "/dashboard"}>
                {ctx ? "Go to Dashboard" : "Get started"}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href="/login">Sign in</Link>
            </Button>
          </div>
        </div>

        <section className="mt-20 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="lifeos-card lifeos-card-hover p-5"
              >
                <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
                  <Icon className="h-4 w-4" />
                </div>
                <h2 className="text-sm font-semibold text-slate-100">{f.title}</h2>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                  {f.desc}
                </p>
              </div>
            );
          })}
        </section>
      </main>
    </div>
  );
}
