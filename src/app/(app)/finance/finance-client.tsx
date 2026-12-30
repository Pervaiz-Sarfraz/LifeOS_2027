"use client";

import { useState, useTransition } from "react";
import { Lock, Plus, Wallet } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, SelectField } from "@/components/ui/input";
import { Badge, ProgressBar } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import {
  createFinanceEntry,
  createFinancialGoal,
  recordSavingsTransaction,
} from "@/features/secondary/actions";
import { formatCurrency } from "@/lib/utils";
import type { FinanceEntry, FinancialGoal } from "@/types/database";

export function FinanceClient({
  goals,
  income,
  expenses,
  todayStr,
}: {
  goals: FinancialGoal[];
  income: FinanceEntry[];
  expenses: FinanceEntry[];
  todayStr: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const totalIncome = income.reduce((s, e) => s + Number(e.amount), 0);
  const totalExpenses = expenses.reduce((s, e) => s + Number(e.amount), 0);
  const totalSavings = goals.reduce((s, g) => s + Number(g.current_amount), 0);

  async function handleGoal(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    const form = e.currentTarget;
    startTransition(async () => {
      const res = await createFinancialGoal({
        title: String(fd.get("title") ?? ""),
        currency: String(fd.get("currency") ?? "PKR"),
        target_amount: Number(fd.get("target_amount") ?? 0),
        current_amount: Number(fd.get("current_amount") ?? 0),
        target_date: String(fd.get("target_date") ?? "") || null,
      });
      if (!res.success) setError(res.error ?? "Failed to add financial goal.");
      else form.reset();
    });
  }

  async function handleEntry(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    const form = e.currentTarget;
    startTransition(async () => {
      const res = await createFinanceEntry({
        entry_kind: String(fd.get("entry_kind") ?? "expense"),
        title: String(fd.get("title") ?? ""),
        amount: Number(fd.get("amount") ?? 0),
        currency: String(fd.get("currency") ?? "PKR"),
        category: String(fd.get("category") ?? "") || null,
        entry_date: String(fd.get("entry_date") ?? todayStr),
      });
      if (!res.success) setError(res.error ?? "Failed to add entry.");
      else form.reset();
    });
  }

  async function handleSavings(goalId: string, amount: number, type: "deposit" | "withdrawal") {
    if (!amount || amount <= 0) return;
    startTransition(async () => {
      const res = await recordSavingsTransaction({
        financial_goal_id: goalId,
        amount,
        transaction_type: type,
        transaction_date: todayStr,
      });
      if (!res.success) setError(res.error ?? "Failed to record savings transaction.");
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-3.5 py-2 text-xs text-emerald-200">
        <Lock className="h-3.5 w-3.5 text-emerald-400" />
        <span>Manual tracking only — no bank connections and excluded from AI by default.</span>
      </div>

      {error ? (
        <div role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
          {error}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-3">
        <Card><CardContent className="p-5"><p className="text-xs text-slate-400">Total Saved (Goals)</p><p className="mt-1 text-2xl font-semibold text-emerald-400">{formatCurrency(totalSavings)}</p></CardContent></Card>
        <Card><CardContent className="p-5"><p className="text-xs text-slate-400">Recorded Income</p><p className="mt-1 text-2xl font-semibold text-slate-100">{formatCurrency(totalIncome)}</p></CardContent></Card>
        <Card><CardContent className="p-5"><p className="text-xs text-slate-400">Recorded Expenses</p><p className="mt-1 text-2xl font-semibold text-rose-300">{formatCurrency(totalExpenses)}</p></CardContent></Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Add Financial Goal</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleGoal} className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2"><Label>Title</Label><Input name="title" required placeholder="Emergency Fund" /></div>
              <div><Label>Target Amount</Label><Input name="target_amount" type="number" min="0" step="any" required /></div>
              <div><Label>Starting Amount</Label><Input name="current_amount" type="number" min="0" step="any" defaultValue="0" /></div>
              <div><Label>Currency</Label><Input name="currency" defaultValue="PKR" /></div>
              <div><Label>Target Date</Label><Input name="target_date" type="date" /></div>
              <div className="sm:col-span-2 flex justify-end"><Button size="sm" type="submit" disabled={pending}><Plus className="h-3.5 w-3.5" /> Add Goal</Button></div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Record Income / Expense</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleEntry} className="grid gap-3 sm:grid-cols-2">
              <div><Label>Type</Label><SelectField name="entry_kind"><option value="income">Income</option><option value="expense">Expense</option></SelectField></div>
              <div><Label>Date</Label><Input name="entry_date" type="date" defaultValue={todayStr} /></div>
              <div className="sm:col-span-2"><Label>Title</Label><Input name="title" required placeholder="Freelance project / Rent" /></div>
              <div><Label>Amount</Label><Input name="amount" type="number" min="1" step="any" required /></div>
              <div><Label>Category</Label><Input name="category" placeholder="Career, Living..." /></div>
              <div className="sm:col-span-2 flex justify-end"><Button size="sm" type="submit" disabled={pending}><Plus className="h-3.5 w-3.5" /> Save Entry</Button></div>
            </form>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-200">Savings Targets</h2>
        {goals.length === 0 ? (
          <EmptyState icon={Wallet} title="No financial goals yet" description="Create a savings target to track contributions manually." />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {goals.map((g) => {
              const pct = g.target_amount > 0 ? Math.min(100, Math.round((Number(g.current_amount) / Number(g.target_amount)) * 100)) : 0;
              return (
                <Card key={g.id}>
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-sm">{g.title}</CardTitle>
                      <Badge variant="default">{pct}%</Badge>
                    </div>
                    <CardDescription>
                      {formatCurrency(Number(g.current_amount), g.currency)} / {formatCurrency(Number(g.target_amount), g.currency)}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <ProgressBar value={pct} />
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => handleSavings(g.id, 5000, "deposit")}>+5,000</Button>
                      <Button size="sm" variant="outline" onClick={() => handleSavings(g.id, 10000, "deposit")}>+10,000</Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Recent Income & Expenses Ledger */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Recent Income</CardTitle>
            <CardDescription>{income.length} recorded entries</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {income.length === 0 ? (
              <p className="text-slate-500">No income entries recorded yet.</p>
            ) : (
              income.slice(0, 10).map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between border-b border-slate-800/70 pb-2 last:border-0 last:pb-0"
                >
                  <div className="min-w-0 pr-2">
                    <p className="truncate font-medium text-slate-200">{entry.title}</p>
                    <p className="text-[11px] text-slate-500">
                      {entry.entry_date}
                      {entry.category ? ` · ${entry.category}` : ""}
                    </p>
                  </div>
                  <span className="shrink-0 font-semibold text-emerald-400">
                    {formatCurrency(Number(entry.amount), entry.currency)}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Recent Expenses</CardTitle>
            <CardDescription>{expenses.length} recorded entries</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {expenses.length === 0 ? (
              <p className="text-slate-500">No expense entries recorded yet.</p>
            ) : (
              expenses.slice(0, 10).map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between border-b border-slate-800/70 pb-2 last:border-0 last:pb-0"
                >
                  <div className="min-w-0 pr-2">
                    <p className="truncate font-medium text-slate-200">{entry.title}</p>
                    <p className="text-[11px] text-slate-500">
                      {entry.entry_date}
                      {entry.category ? ` · ${entry.category}` : ""}
                    </p>
                  </div>
                  <span className="shrink-0 font-semibold text-rose-300">
                    {formatCurrency(Number(entry.amount), entry.currency)}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
