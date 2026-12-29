"use client";

import { useState } from "react";
import { Sparkles, Check, Trash2, Loader2, ShieldCheck, Send } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, SelectField, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import type { AIDraftItem } from "@/lib/validation/schemas";
import type { AIProviderStatus } from "@/lib/ai/types";
import type { Goal } from "@/types/database";

const EXAMPLES = [
  "I studied React for two hours today.",
  "Tomorrow I need to apply for three jobs.",
  "I completed my workout and spent 45 minutes learning Python.",
  "Break my goal of becoming an AI engineer into milestones.",
];

export function AITrackerClient({
  aiStatus,
  goals,
}: {
  aiStatus: AIProviderStatus;
  goals: Pick<Goal, "id" | "title">[];
}) {
  const [message, setMessage] = useState("");
  const [mode, setMode] = useState<"auto" | "activity" | "task" | "goal_breakdown" | "daily_plan" | "summary">("auto");
  const [selectedGoalId, setSelectedGoalId] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [assistantMsg, setAssistantMsg] = useState<string | null>(null);
  const [clarification, setClarification] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<AIDraftItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleExtract(e: React.FormEvent) {
    e.preventDefault();
    if (!message.trim()) return;
    setLoading(true);
    setError(null);
    setSuccess(null);
    setAssistantMsg(null);
    setClarification(null);

    try {
      const res = await fetch("/api/ai/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: message.trim(), mode }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Extraction failed.");
        return;
      }
      setAssistantMsg(json.result?.assistant_message ?? null);
      setClarification(
        json.result?.clarification_needed ? json.result?.clarification_question ?? null : null
      );
      setDrafts(Array.isArray(json.result?.drafts) ? json.result.drafts : []);
    } catch {
      setError("Network error. You can always log records manually in My Day or Tasks.");
    } finally {
      setLoading(false);
    }
  }

  function updateDraftTitle(idx: number, title: string) {
    setDrafts((prev) => prev.map((d, i) => (i === idx ? { ...d, title } : d)));
  }

  function removeDraft(idx: number) {
    setDrafts((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleConfirm() {
    if (drafts.length === 0) return;
    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await fetch("/api/ai/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goal_id: selectedGoalId || null,
          drafts,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Could not save confirmed drafts.");
        return;
      }
      const s = json.saved ?? {};
      setSuccess(
        `Saved: ${s.activities ?? 0} activities, ${s.tasks ?? 0} tasks, ${s.milestones ?? 0} milestones.`
      );
      setDrafts([]);
      setMessage("");
    } catch {
      setError("Could not save confirmed drafts.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0c121b] px-4 py-3 text-xs">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-emerald-400" />
          <span className="text-slate-300">{aiStatus.message}</span>
        </div>
        <Badge variant={aiStatus.provider === "groq" && aiStatus.configured ? "default" : "teal"}>
          Provider: {aiStatus.provider}
          {aiStatus.model ? ` (${aiStatus.model})` : ""}
        </Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-emerald-400" />
            Natural-Language Capture
          </CardTitle>
          <CardDescription>
            Every AI output is an editable draft. Nothing is saved until you confirm.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {EXAMPLES.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => setMessage(ex)}
                className="rounded-full border border-slate-800 bg-slate-900/60 px-3 py-1 text-[11px] text-slate-400 transition-colors hover:border-emerald-500/40 hover:text-slate-100 cursor-pointer"
              >
                &ldquo;{ex}&rdquo;
              </button>
            ))}
          </div>

          <form onSubmit={handleExtract} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ai-mode">Mode</Label>
                <SelectField
                  id="ai-mode"
                  value={mode}
                  onChange={(e) => setMode(e.target.value as typeof mode)}
                >
                  <option value="auto">Auto-detect (activity or task)</option>
                  <option value="activity">Extract activity</option>
                  <option value="task">Extract task</option>
                  <option value="goal_breakdown">Break goal into milestones</option>
                  <option value="daily_plan">Daily planning suggestion</option>
                  <option value="summary">Progress summary</option>
                </SelectField>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ai-goal">Link drafts to goal (required for milestones)</Label>
                <SelectField
                  id="ai-goal"
                  value={selectedGoalId}
                  onChange={(e) => setSelectedGoalId(e.target.value)}
                >
                  <option value="">No linked goal</option>
                  {goals.map((g) => (
                    <option key={g.id} value={g.id}>{g.title}</option>
                  ))}
                </SelectField>
              </div>
            </div>

            <Textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Describe what you accomplished or what you plan to do..."
              className="min-h-[96px]"
            />

            <div className="flex justify-end">
              <Button type="submit" disabled={loading || !message.trim()}>
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                Generate Draft
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {error ? (
        <div role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
          {error}
        </div>
      ) : null}
      {success ? (
        <div role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
          {success}
        </div>
      ) : null}

      {assistantMsg ? (
        <Card className="border-emerald-500/25">
          <CardContent className="p-4 text-sm text-slate-200">
            <p>{assistantMsg}</p>
            {clarification ? (
              <p className="mt-2 text-xs text-amber-300">
                Clarification needed: {clarification}
              </p>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      {drafts.length > 0 ? (
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Review Editable Drafts ({drafts.length})</CardTitle>
              <CardDescription>Confirm only accurate records before saving to your workspace</CardDescription>
            </div>
            <Button onClick={handleConfirm} disabled={saving} size="sm">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              Confirm & Save All
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {drafts.map((draft, idx) => (
              <div
                key={idx}
                className="flex flex-col gap-2 rounded-lg border border-slate-800 bg-slate-900/50 p-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="default">{draft.kind}</Badge>
                    {draft.kind === "activity" ? (
                      <>
                        <Badge variant="secondary">{draft.activity_type}</Badge>
                        <Badge variant={draft.status === "completed" ? "default" : "sky"}>
                          {draft.status}
                        </Badge>
                        <span className="text-[11px] text-slate-400">{draft.activity_date}</span>
                        {draft.duration_minutes ? (
                          <span className="text-[11px] text-emerald-300">{draft.duration_minutes} min</span>
                        ) : null}
                      </>
                    ) : null}
                    {draft.kind === "task" ? (
                      <>
                        <Badge variant="amber">{draft.priority}</Badge>
                        {draft.due_date ? (
                          <span className="text-[11px] text-slate-400">Due {draft.due_date}</span>
                        ) : null}
                      </>
                    ) : null}
                  </div>
                  <Input
                    value={draft.title}
                    onChange={(e) => updateDraftTitle(idx, e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="Remove draft"
                  onClick={() => removeDraft(idx)}
                >
                  <Trash2 className="h-4 w-4 text-slate-500 hover:text-rose-400" />
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
