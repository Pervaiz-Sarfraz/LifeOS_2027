"use client";

import { useState, useTransition } from "react";
import { ClipboardCheck } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label, SelectField, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { upsertReview } from "@/features/secondary/actions";
import type { WeeklyReview } from "@/types/database";

export function ReviewsClient({
  reviews,
  weekBounds,
  monthBounds,
}: {
  reviews: WeeklyReview[];
  weekBounds: { start: string; end: string };
  monthBounds: { start: string; end: string };
}) {
  const [reviewType, setReviewType] = useState<"weekly" | "monthly">("weekly");
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const bounds = reviewType === "weekly" ? weekBounds : monthBounds;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMsg(null);
    setError(null);
    const fd = new FormData(e.currentTarget);
    const form = e.currentTarget;
    startTransition(async () => {
      const res = await upsertReview({
        review_type: reviewType,
        period_start: bounds.start,
        period_end: bounds.end,
        wins: String(fd.get("wins") ?? "") || null,
        challenges: String(fd.get("challenges") ?? "") || null,
        lessons: String(fd.get("lessons") ?? "") || null,
        next_focus: String(fd.get("next_focus") ?? "") || null,
      });
      if (!res.success) setError(res.error ?? "Failed to save review.");
      else {
        setMsg(`Saved ${reviewType} review for ${bounds.start} → ${bounds.end}.`);
        form.reset();
      }
    });
  }

  return (
    <div className="space-y-6">
      {error ? <div role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">{error}</div> : null}
      {msg ? <div role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">{msg}</div> : null}

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Write Review</CardTitle>
              <CardDescription>Period: {bounds.start} → {bounds.end}</CardDescription>
            </div>
            <SelectField
              className="w-36 h-9 text-xs"
              value={reviewType}
              onChange={(e) => setReviewType(e.target.value as "weekly" | "monthly")}
            >
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </SelectField>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5"><Label>Key wins</Label><Textarea name="wins" placeholder="What went well?" /></div>
            <div className="space-y-1.5"><Label>Challenges</Label><Textarea name="challenges" placeholder="What blocked progress?" /></div>
            <div className="space-y-1.5"><Label>Lessons learned</Label><Textarea name="lessons" placeholder="What will you do differently?" /></div>
            <div className="space-y-1.5"><Label>Next period focus</Label><Textarea name="next_focus" placeholder="Top priorities ahead..." /></div>
            <div className="sm:col-span-2 flex justify-end"><Button type="submit" size="sm" disabled={pending}>Save Review</Button></div>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-200">Past Reviews</h2>
        {reviews.length === 0 ? (
          <EmptyState icon={ClipboardCheck} title="No reviews saved yet" description="Complete your first weekly or monthly reflection above." />
        ) : (
          reviews.map((r) => (
            <Card key={r.id}>
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2">
                  <Badge variant="default">{r.review_type}</Badge>
                  <span className="text-xs text-slate-400">{r.period_start} → {r.period_end}</span>
                </div>
              </CardHeader>
              <CardContent className="grid gap-3 text-xs text-slate-300 sm:grid-cols-2">
                {r.wins ? <div><p className="font-semibold text-slate-100">Wins</p><p className="mt-0.5 text-slate-400">{r.wins}</p></div> : null}
                {r.challenges ? <div><p className="font-semibold text-slate-100">Challenges</p><p className="mt-0.5 text-slate-400">{r.challenges}</p></div> : null}
                {r.lessons ? <div><p className="font-semibold text-slate-100">Lessons</p><p className="mt-0.5 text-slate-400">{r.lessons}</p></div> : null}
                {r.next_focus ? <div><p className="font-semibold text-slate-100">Next Focus</p><p className="mt-0.5 text-slate-400">{r.next_focus}</p></div> : null}
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
