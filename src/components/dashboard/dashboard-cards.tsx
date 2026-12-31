"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  TrendingUp,
  BatteryLow,
  Trophy,
  ArrowRight,
  Target,
} from "lucide-react";
import { SolarCard, type SolarVariant } from "@/components/ui/solar-card";
import { DetailDialog } from "@/components/ui/detail-dialog";
import { GoalOrbitRing } from "@/components/dashboard/goal-orbit-ring";

export interface InsightCardItem {
  id: string;
  eyebrow: string;
  title: string;
  summary: string;
  variant: SolarVariant;
  icon: "lacking" | "improve" | "energy" | "achievements";
  metricLabel: string;
  details: string[];
  emptyMessage: string;
  actionLabel: string;
  actionHref: string;
}

export interface GoalPreviewItem {
  id: string;
  title: string;
  description: string | null;
  progress: number;
  completedMilestones: number;
  totalMilestones: number;
  priority: string;
  targetDate: string | null;
  color: string;
}

const ICONS = {
  lacking: AlertTriangle,
  improve: TrendingUp,
  energy: BatteryLow,
  achievements: Trophy,
} as const;

const ICON_COLORS = {
  lacking: "text-[#f0b492] bg-rose-500/12 border-rose-400/25",
  improve: "text-[#c7f042] bg-[#c7f042]/12 border-[#c7f042]/28",
  energy: "text-[#6ec1dc] bg-[#6ec1dc]/12 border-[#6ec1dc]/28",
  achievements: "text-[#8fd9c1] bg-[#58b89a]/12 border-[#58b89a]/28",
} as const;

export function DashboardInsightCards({ items }: { items: InsightCardItem[] }) {
  const [selected, setSelected] = React.useState<InsightCardItem | null>(null);

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((item, idx) => {
          const Icon = ICONS[item.icon];
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelected(item)}
              className="group text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c7f042] rounded-2xl cursor-pointer"
            >
              <SolarCard variant={item.variant} delayMs={idx * 45} className="h-full p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div
                    className={`flex h-7 w-7 items-center justify-center rounded-lg border ${ICON_COLORS[item.icon]}`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </div>
                  <span className="text-[11px] font-semibold tabular-nums text-[#f3f5f0]">
                    {item.metricLabel}
                  </span>
                </div>
                <h2 className="mt-2.5 font-display text-[13px] font-normal tracking-tight text-[#f3f5f0]">
                  {item.title}
                </h2>
                <p className="mt-0.5 line-clamp-1 text-[11px] text-[#9da698]">
                  {item.summary}
                </p>
                <span className="mt-2.5 inline-flex items-center gap-1 text-[10px] font-medium text-[#c7f042]/90 opacity-85 transition-opacity group-hover:opacity-100">
                  View details <ArrowRight className="h-2.5 w-2.5" />
                </span>
              </SolarCard>
            </button>
          );
        })}
      </div>

      <DetailDialog
        open={selected !== null}
        onClose={() => setSelected(null)}
        eyebrow={selected?.eyebrow}
        title={selected?.title ?? ""}
        subtitle={selected?.summary}
        footer={
          selected ? (
            <Link
              href={selected.actionHref}
              onClick={() => setSelected(null)}
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#c7f042] px-4 text-xs font-semibold text-[#0c0e09] hover:bg-[#d4f760]"
            >
              {selected.actionLabel} <ArrowRight className="h-3 w-3" />
            </Link>
          ) : null
        }
      >
        {selected ? (
          selected.details.length === 0 ? (
            <p className="py-3 text-xs leading-relaxed text-[#9da698]">
              {selected.emptyMessage}
            </p>
          ) : (
            <ul className="space-y-2 py-2 text-xs text-[#e2e7df]">
              {selected.details.map((line) => (
                <li
                  key={line}
                  className="flex items-start gap-2.5 rounded-lg border border-white/8 bg-[#101210] px-3 py-2"
                >
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#c7f042]" />
                  <span className="leading-relaxed">{line}</span>
                </li>
              ))}
            </ul>
          )
        ) : null}
      </DetailDialog>
    </>
  );
}

export function DashboardGoalsList({ goals }: { goals: GoalPreviewItem[] }) {
  const [selected, setSelected] = React.useState<GoalPreviewItem | null>(null);

  if (goals.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#c7f042]/24 bg-[#101210]/65 px-5 py-7 text-center">
        <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-full bg-[#c7f042]/12 text-[#c7f042]">
          <Target className="h-4 w-4" />
        </div>
        <p className="font-display text-sm font-normal text-[#f3f5f0]">No active goals</p>
        <p className="mt-1 text-[11px] text-[#9da698]">
          Create your first goal to track milestones.
        </p>
        <Link
          href="/goals"
          className="mt-3 inline-flex h-7 items-center rounded-full border border-[#c7f042]/30 bg-[#1a1e19] px-3.5 text-[11px] font-medium text-[#d8f778] hover:bg-[#232821]"
        >
          Create goal
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-2">
        {goals.map((g) => (
          <button
            key={g.id}
            type="button"
            onClick={() => setSelected(g)}
            className="flex w-full items-center gap-3 rounded-xl border border-white/8 bg-[#101210]/70 px-3 py-2 text-left transition-colors hover:border-[#c7f042]/40 hover:bg-[#1a1e19] cursor-pointer"
          >
            <GoalOrbitRing value={g.progress} size={38} stroke={3} color={g.color} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-xs font-normal text-[#f3f5f0]">
                {g.title}
              </p>
              <p className="truncate text-[10px] text-[#9da698]">
                {g.completedMilestones}/{g.totalMilestones} milestones
              </p>
            </div>
            <ArrowRight className="h-3 w-3 shrink-0 text-[#778073]" />
          </button>
        ))}
      </div>

      <DetailDialog
        open={selected !== null}
        onClose={() => setSelected(null)}
        eyebrow={`Goal · ${selected?.priority ?? ""}`}
        title={selected?.title ?? ""}
        subtitle={selected?.description || "No description added for this goal yet."}
        footer={
          <Link
            href="/goals"
            onClick={() => setSelected(null)}
            className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#c7f042] px-4 text-xs font-semibold text-[#0c0e09] hover:bg-[#d4f760]"
          >
            Open Goals <ArrowRight className="h-3 w-3" />
          </Link>
        }
      >
        {selected ? (
          <div className="flex items-center gap-4 py-2">
            <GoalOrbitRing value={selected.progress} size={64} stroke={5} color={selected.color} />
            <div className="space-y-1 text-xs text-[#c6cec2]">
              <p>
                Milestones:{" "}
                <span className="font-medium text-[#f8faf7]">
                  {selected.completedMilestones} of {selected.totalMilestones} completed
                </span>
              </p>
              <p>
                Target date:{" "}
                <span className="font-medium text-[#f8faf7]">
                  {selected.targetDate || "Not set"}
                </span>
              </p>
            </div>
          </div>
        ) : null}
      </DetailDialog>
    </>
  );
}
