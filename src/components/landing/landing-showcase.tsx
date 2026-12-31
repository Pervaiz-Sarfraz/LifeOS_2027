"use client";

import * as React from "react";
import Link from "next/link";
import {
  Mic,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  TrendingUp,
  BatteryLow,
  Trophy,
  ArrowRight,
  Plus,
  Minus,
  Sun,
  CalendarDays,
  Image as ImageIcon,
  BarChart3,
  Wand2,
  ShieldCheck,
} from "lucide-react";
import { SolarCard, type SolarVariant } from "@/components/ui/solar-card";
import { DetailDialog } from "@/components/ui/detail-dialog";
import { HorizonBannerArt, GoalMountainArt } from "@/components/ui/horizon-banner";
import { BodyMindStrip } from "@/components/dashboard/body-mind-strip";
import { DayOrbitWidget } from "@/components/dashboard/day-orbit-widget";

interface CardEntry {
  id: string;
  icon: React.ComponentType<{ className?: string }>;
  eyebrow: string;
  title: string;
  shortDesc: string;
  fullDesc: string;
  bullets: string[];
  variant: SolarVariant;
  href: string;
  actionLabel: string;
}

const AI_FEATURES: CardEntry[] = [
  {
    id: "ai-voice",
    icon: Mic,
    eyebrow: "Voice-First AI",
    title: "Talk through your whole day",
    shortDesc: "Speak naturally for 1–2 minutes; LifeOS transcribes and organizes everything.",
    fullDesc:
      "Record a voice update instead of manually filling forms. Groq speech-to-text transcribes your note and our analysis engine maps completed tasks, new plans, habits, and reflections across your workspace.",
    bullets: [
      "Server-side Groq Whisper transcription",
      "Edit the transcript before AI analysis",
      "Audio is not permanently stored by default",
    ],
    variant: "lime",
    href: "/ai-tracker",
    actionLabel: "Try AI Voice Capture",
  },
  {
    id: "ai-drafts",
    icon: CheckCircle2,
    eyebrow: "Draft-Safe AI",
    title: "Review before anything saves",
    shortDesc: "Every AI suggestion appears as an editable draft for your confirmation.",
    fullDesc:
      "AI never overwrites your workspace blindly or executes SQL. You approve, edit, or reject every proposed task, milestone, or habit before it touches PostgreSQL.",
    bullets: [
      "Zod-validated structured JSON outputs",
      "Edit dates, titles, and priorities before saving",
      "Reject an entire analysis with zero changes",
    ],
    variant: "emerald",
    href: "/ai-tracker",
    actionLabel: "Open AI Tracker",
  },
  {
    id: "ai-goals",
    icon: Wand2,
    eyebrow: "Goal Breakdown",
    title: "Turn big goals into milestones",
    shortDesc: "Break 2027 ambitions into clear, measurable steps automatically.",
    fullDesc:
      "Tell LifeOS what you want to achieve and get a structured milestone plan tied to your active workspace categories, avoiding duplicates.",
    bullets: [
      "Context-aware of existing goals & tasks",
      "Detects ambiguous references and asks first",
      "Links daily actions to long-term goals",
    ],
    variant: "lime",
    href: "/goals",
    actionLabel: "Explore Goals",
  },
  {
    id: "ai-privacy",
    icon: ShieldCheck,
    eyebrow: "Private by Default",
    title: "Your journal stays yours",
    shortDesc: "Journals, mood notes, and finances are excluded from AI by default.",
    fullDesc:
      "Sensitive records are locked behind PostgreSQL Row Level Security and never sent to AI providers unless you explicitly opt in for a specific request.",
    bullets: [
      "Manual fallback when AI is disabled",
      "Zero browser exposure of API keys",
      "Multi-tenant workspace isolation verified by RLS",
    ],
    variant: "water",
    href: "/settings",
    actionLabel: "Privacy Settings",
  },
];

const CLARITY_CARDS: CardEntry[] = [
  {
    id: "lacking",
    icon: AlertTriangle,
    eyebrow: "Gap Radar",
    title: "What you're lacking",
    shortDesc: "Overdue work, missed habits, zero focus.",
    fullDesc:
      "Spot silent friction directly from your saved database records before a missed day turns into a missed month.",
    bullets: [
      "Overdue and stalled priority tasks",
      "Scheduled habits still unchecked today",
      "Days with zero deep focus time logged",
    ],
    variant: "lime",
    href: "/tasks",
    actionLabel: "Review Tasks",
  },
  {
    id: "improve",
    icon: TrendingUp,
    eyebrow: "Next Steps",
    title: "How to improve",
    shortDesc: "One realistic step for every real gap.",
    fullDesc:
      "Every gap turns into an actionable recommendation linked straight to the task, habit, or focus block that moves you forward.",
    bullets: [
      "Top overdue or priority task to close first",
      "Quick habit recovery suggestion",
      "Suggested 25-minute deep focus block",
    ],
    variant: "emerald",
    href: "/my-day",
    actionLabel: "Open My Day",
  },
  {
    id: "energy",
    icon: BatteryLow,
    eyebrow: "Well-Being",
    title: "Energy drainers",
    shortDesc: "See what quietly lowers your energy.",
    fullDesc:
      "Connects low mood/energy check-ins, overdue backlog, and skipped routines gently without inventing fake health scores.",
    bullets: [
      "Low mood & energy trends from check-ins",
      "Overdue backlog adding mental drag",
      "Difficulties flagged from your own notes",
    ],
    variant: "water",
    href: "/journal",
    actionLabel: "Open Journal",
  },
  {
    id: "achievements",
    icon: Trophy,
    eyebrow: "Momentum",
    title: "Achievements",
    shortDesc: "Completed tasks, milestones, real wins.",
    fullDesc:
      "Celebrate consistent real progress so your operating system feels energizing every evening.",
    bullets: [
      "Completed tasks & milestone wins",
      "Active habit streaks preserved forever",
      "Server-timed focus and logged daily wins",
    ],
    variant: "lime",
    href: "/reviews",
    actionLabel: "Open Reviews",
  },
];

const WHATS_INSIDE = [
  {
    title: "Today",
    desc: "Habits, top 3 priorities, body & mind, mood sky.",
    href: "/dashboard",
    icon: Sun,
    art: "horizon" as const,
  },
  {
    title: "Week",
    desc: "Calendar blocks, Google Calendar sync, streaks.",
    href: "/calendar",
    icon: CalendarDays,
    art: "orbit" as const,
  },
  {
    title: "Vision",
    desc: "Goals, milestones, savings jars, vision board.",
    href: "/vision-board",
    icon: ImageIcon,
    art: "mountain" as const,
  },
  {
    title: "Year",
    desc: "Analytics, weekly & monthly reviews for 2027+.",
    href: "/analytics",
    icon: BarChart3,
    art: "bars" as const,
  },
];

const FAQS = [
  {
    q: "How is LifeOS 2027 different from a static planner?",
    a: "LifeOS 2027 includes a built-in Voice-First AI Life Manager, real PostgreSQL persistence, multi-tenant Row Level Security, server-timed focus sessions, and Google Calendar sync — while staying usable in manual mode.",
  },
  {
    q: "Can anyone else see my private journal or tasks?",
    a: "No. Every user gets a separate private workspace protected by PostgreSQL Row Level Security policies. Even journals and finances stay excluded from AI prompts by default.",
  },
  {
    q: "Does AI overwrite my tasks automatically?",
    a: "Never. Every AI extraction returns an editable draft validated by Zod. Nothing is saved until you explicitly review and confirm it.",
  },
  {
    q: "Can I keep using it after 2027?",
    a: "Yes. 2027 is the starting planning year with zero expiry or forced reset — carry your goals, logs, and streaks into 2028 and beyond.",
  },
];

const TICKER_WORDS = [
  "GOALS",
  "AI VOICE",
  "HABITS",
  "FOCUS",
  "WATER",
  "SLEEP",
  "GROWTH",
  "CLARITY",
  "SAVINGS",
  "REVIEWS",
];

export function LandingShowcase() {
  const [selected, setSelected] = React.useState<CardEntry | null>(null);
  const [openFaq, setOpenFaq] = React.useState<number | null>(0);

  return (
    <div className="space-y-20">
      {/* Bold Acid-Lime Marquee Strip */}
      <div className="relative -mx-6 overflow-hidden border-y border-white/8 bg-[#101210] py-4 select-none">
        <div className="flex w-max animate-marquee items-center gap-10 whitespace-nowrap font-display text-2xl font-bold tracking-tight sm:text-3xl">
          {[...TICKER_WORDS, ...TICKER_WORDS].map((word, i) => (
            <span
              key={`${word}-${i}`}
              className={i % 2 === 0 ? "text-[#c7f042]" : "text-[#f3f5f0]"}
            >
              {word}
            </span>
          ))}
        </div>
      </div>

      {/* Highlighted Voice-First AI Showcase (our key differentiator!) */}
      <section aria-label="AI features" className="space-y-6">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#c7f042]/14 px-3 py-1 text-[11px] font-semibold text-[#c7f042] border border-[#c7f042]/30">
              <Sparkles className="h-3.5 w-3.5" /> Built-in AI — Not just a static planner
            </span>
            <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-[#f3f5f0] sm:text-4xl">
              Speak your day.{" "}
              <span className="text-[#c7f042]">AI organizes the rest.</span>
            </h2>
          </div>
          <Link
            href="/ai-tracker"
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#c7f042] px-4 text-xs font-semibold text-[#0c0e09] hover:bg-[#d4f760]"
          >
            Open AI Tracker <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {AI_FEATURES.map((card, idx) => {
            const Icon = card.icon;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => setSelected(card)}
                className="group text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c7f042] rounded-2xl"
              >
                <SolarCard variant={card.variant} delayMs={idx * 50} className="h-full p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#c7f042]/14 border border-[#c7f042]/28 text-[#c7f042]">
                      <Icon className="h-4 w-4" />
                    </div>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#9da698]">
                      {card.eyebrow}
                    </span>
                  </div>
                  <h3 className="mt-3.5 font-display text-sm font-medium text-[#f3f5f0]">
                    {card.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#9da698]">
                    {card.shortDesc}
                  </p>
                  <span className="mt-3 inline-flex items-center gap-1 text-[11px] font-medium text-[#c7f042]">
                    Details <ArrowRight className="h-3 w-3" />
                  </span>
                </SolarCard>
              </button>
            );
          })}
        </div>
      </section>

      {/* Interactive Body & Mind 4-Card Strip */}
      <section aria-label="Interactive Body and Mind preview" className="space-y-4">
        <div className="text-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#c7f042]">
            Interactive preview
          </p>
          <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-[#f3f5f0] sm:text-3xl">
            Track your energy, hydration &amp; rhythm
          </h2>
        </div>
        <BodyMindStrip demoMode />
      </section>

      {/* What's Inside — 4 Visual Modules */}
      <section aria-label="What is inside" className="space-y-6">
        <div className="text-center">
          <h2 className="font-display text-3xl font-semibold tracking-tight text-[#f3f5f0] sm:text-4xl">
            What is <span className="text-[#c7f042]">inside</span>
          </h2>
          <p className="mt-1.5 text-sm text-[#9da698]">
            Four focused spaces. About three minutes a day.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {WHATS_INSIDE.map((item, idx) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.title}
                href={item.href}
                className="group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c7f042] rounded-2xl"
              >
                <SolarCard variant={idx % 2 === 0 ? "lime" : "neutral"} delayMs={idx * 55} className="h-full overflow-hidden">
                  <div className="relative h-32 w-full overflow-hidden border-b border-white/8 bg-[#0f110f]">
                    {item.art === "horizon" ? (
                      <HorizonBannerArt mood="good" className="h-full w-full" />
                    ) : item.art === "mountain" ? (
                      <GoalMountainArt className="h-full w-full" />
                    ) : item.art === "orbit" ? (
                      <div className="flex h-full items-center justify-center p-3">
                        <div className="grid w-full grid-cols-3 gap-1.5">
                          {["Deep work", "Workout", "Review", "AI Plan", "Calls", "Read"].map(
                            (b, bi) => (
                              <div
                                key={b}
                                className={`rounded-lg px-2 py-2 text-[10px] font-medium ${
                                  bi === 0 || bi === 3
                                    ? "bg-[#c7f042] text-[#0c0e09]"
                                    : bi === 2
                                    ? "bg-[#58b89a]/35 text-[#e2f5ee]"
                                    : "bg-[#1e231c] text-[#c6cec2]"
                                }`}
                              >
                                {b}
                              </div>
                            )
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="flex h-full items-end justify-center gap-2 px-6 pb-4 pt-6">
                        {[38, 62, 48, 84, 72, 92, 68].map((h, bi) => (
                          <div
                            key={bi}
                            className="w-4 rounded-t-md bg-gradient-to-t from-[#58b89a]/60 to-[#c7f042]"
                            style={{ height: `${h}%` }}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="p-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-sm font-medium text-[#f3f5f0] flex items-center gap-1.5">
                        <Icon className="h-3.5 w-3.5 text-[#c7f042]" />
                        {item.title}
                      </h3>
                      <ArrowRight className="h-3.5 w-3.5 text-[#778073] transition-transform group-hover:translate-x-0.5 group-hover:text-[#c7f042]" />
                    </div>
                    <p className="mt-1 text-xs text-[#9da698]">{item.desc}</p>
                  </div>
                </SolarCard>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Life Clarity Cards + Day Orbit */}
      <section aria-label="Life clarity and self-awareness" className="grid gap-4 lg:grid-cols-12">
        <div className="grid gap-3 sm:grid-cols-2 lg:col-span-8">
          {CLARITY_CARDS.map((card, idx) => {
            const Icon = card.icon;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => setSelected(card)}
                className="group text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c7f042] rounded-2xl"
              >
                <SolarCard variant={card.variant} delayMs={idx * 45} className="h-full p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#1a1e19] text-[#c7f042]">
                      <Icon className="h-4 w-4" />
                    </div>
                    <span className="text-[10px] font-medium uppercase tracking-wider text-[#9da698]">
                      {card.eyebrow}
                    </span>
                  </div>
                  <h3 className="mt-3 font-display text-sm font-medium text-[#f3f5f0]">
                    {card.title}
                  </h3>
                  <p className="mt-1 text-xs text-[#9da698]">{card.shortDesc}</p>
                  <span className="mt-2.5 inline-flex items-center gap-1 text-[10px] font-medium text-[#c7f042]">
                    Open details <ArrowRight className="h-2.5 w-2.5" />
                  </span>
                </SolarCard>
              </button>
            );
          })}
        </div>
        <div className="lg:col-span-4">
          <DayOrbitWidget
            taskCompletionRatio={0.74}
            habitCompletionRatio={0.85}
            focusMinutesToday={95}
            timezone="Asia/Karachi"
            demoHour={14.5}
          />
        </div>
      </section>

      {/* Acid-Lime 4-Step Band */}
      <section className="-mx-6 rounded-3xl bg-[#c7f042] px-6 py-14 text-[#0c0e09] sm:px-10">
        <div className="mx-auto max-w-5xl">
          <div className="text-center">
            <h2 className="font-display text-2xl font-bold uppercase tracking-tight sm:text-3xl">
              How to get started
            </h2>
            <p className="mt-1.5 text-sm font-medium text-[#212618]">
              Private workspace. Takes less than two minutes.
            </p>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { n: "1", t: "Create your account", d: "Gets a private RLS-protected workspace." },
              { n: "2", t: "Pick your focus", d: "Goals, habits, water, sleep, and mood." },
              { n: "3", t: "Speak to AI Tracker", d: "Turn daily updates into confirmed plans." },
              { n: "4", t: "Review every week", d: "Spot gaps, energy drainers & real wins." },
            ].map((step) => (
              <div
                key={step.n}
                className="rounded-2xl bg-[#0e100d] p-5 text-[#f3f5f0] shadow-lg"
              >
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#c7f042] text-xs font-bold text-[#0c0e09]">
                  {step.n}
                </span>
                <h3 className="mt-3 font-display text-sm font-semibold">{step.t}</h3>
                <p className="mt-1 text-xs text-[#9da698]">{step.d}</p>
              </div>
            ))}
          </div>
          <div className="mt-8 text-center">
            <Link
              href="/signup"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-[#0e100d] px-7 text-sm font-semibold text-[#f3f5f0] transition-transform hover:scale-[1.02]"
            >
              Start my 2027 <ArrowRight className="h-4 w-4 text-[#c7f042]" />
            </Link>
          </div>
        </div>
      </section>

      {/* Quick Questions FAQ */}
      <section aria-label="FAQ" className="mx-auto max-w-3xl space-y-5">
        <h2 className="text-center font-display text-2xl font-semibold tracking-tight text-[#f3f5f0] sm:text-3xl">
          Quick <span className="text-[#c7f042]">questions</span>
        </h2>
        <div className="divide-y divide-white/8 border-y border-white/8">
          {FAQS.map((item, idx) => {
            const open = openFaq === idx;
            return (
              <div key={item.q} className="py-4">
                <button
                  type="button"
                  onClick={() => setOpenFaq(open ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 text-left text-sm font-medium text-[#f3f5f0] cursor-pointer"
                >
                  <span>{item.q}</span>
                  {open ? (
                    <Minus className="h-4 w-4 shrink-0 text-[#c7f042]" />
                  ) : (
                    <Plus className="h-4 w-4 shrink-0 text-[#c7f042]" />
                  )}
                </button>
                {open ? (
                  <p className="mt-2.5 text-xs leading-relaxed text-[#9da698]">
                    {item.a}
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>

      {/* Final Acid-Lime CTA Band */}
      <section className="-mx-6 rounded-3xl bg-[#c7f042] px-6 py-12 text-center text-[#0c0e09]">
        <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
          2027 is your year
        </h2>
        <p className="mt-2 text-sm font-medium text-[#212618]">
          Tick one habit today. Let AI organize the rest.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/signup"
            className="inline-flex h-10 items-center rounded-full bg-[#0e100d] px-6 text-xs font-semibold text-[#f3f5f0] hover:opacity-90"
          >
            Create free workspace
          </Link>
          <Link
            href="/login"
            className="inline-flex h-10 items-center rounded-full border border-[#0e100d]/40 px-6 text-xs font-semibold text-[#0c0e09] hover:bg-[#0e100d]/10"
          >
            Sign in
          </Link>
        </div>
      </section>

      {/* Click-to-open Detail Dialog */}
      <DetailDialog
        open={selected !== null}
        onClose={() => setSelected(null)}
        eyebrow={selected?.eyebrow}
        title={selected?.title ?? ""}
        subtitle={selected?.fullDesc}
        footer={
          selected ? (
            <Link
              href={selected.href}
              onClick={() => setSelected(null)}
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#c7f042] px-4 text-xs font-semibold text-[#0c0e09] hover:bg-[#d4f760]"
            >
              {selected.actionLabel} <ArrowRight className="h-3 w-3" />
            </Link>
          ) : null
        }
      >
        {selected ? (
          <ul className="space-y-2 py-2 text-xs text-[#e2e7df]">
            {selected.bullets.map((b) => (
              <li
                key={b}
                className="flex items-start gap-2.5 rounded-lg border border-white/8 bg-[#101210] px-3 py-2"
              >
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#c7f042]" />
                <span>{b}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </DetailDialog>
    </div>
  );
}
