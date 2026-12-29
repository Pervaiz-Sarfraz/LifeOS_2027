"use client";

import { useState, useTransition } from "react";
import { Image as ImageIcon, Plus, Archive } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, SelectField, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { archiveVisionItem, createVisionItem } from "@/features/secondary/actions";
import type { Goal, LifeCategory, VisionItem } from "@/types/database";

export function VisionBoardClient({
  items,
  goals,
  categories,
}: {
  items: VisionItem[];
  goals: Pick<Goal, "id" | "title">[];
  categories: LifeCategory[];
}) {
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    const payload = {
      title: String(fd.get("title") ?? ""),
      description: String(fd.get("description") ?? "") || null,
      image_url: String(fd.get("image_url") ?? "") || null,
      category_id: String(fd.get("category_id") ?? "") || null,
      goal_id: String(fd.get("goal_id") ?? "") || null,
      target_date: String(fd.get("target_date") ?? "") || null,
    };
    const form = e.currentTarget;
    startTransition(async () => {
      const res = await createVisionItem(payload);
      if (!res.success) {
        setError(res.error ?? "Could not add vision item.");
        return;
      }
      form.reset();
      setShowForm(false);
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <Button size="sm" onClick={() => setShowForm((v) => !v)}>
          <Plus className="h-4 w-4" /> {showForm ? "Cancel" : "Add Vision Item"}
        </Button>
      </div>
      {error ? (
        <div role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
          {error}
        </div>
      ) : null}

      {showForm ? (
        <Card>
          <CardContent className="p-5">
            <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="v-title">Title</Label>
                <Input id="v-title" name="title" required placeholder="e.g., Launch my first profitable AI SaaS" />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="v-img">Image URL (optional, https://)</Label>
                <Input id="v-img" name="image_url" type="url" placeholder="https://..." />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="v-cat">Category</Label>
                <SelectField id="v-cat" name="category_id">
                  <option value="">None</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </SelectField>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="v-goal">Linked goal</Label>
                <SelectField id="v-goal" name="goal_id">
                  <option value="">None</option>
                  {goals.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
                </SelectField>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="v-desc">Description</Label>
                <Textarea id="v-desc" name="description" />
              </div>
              <div className="sm:col-span-2 flex justify-end">
                <Button type="submit" disabled={pending}>Save Item</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {items.length === 0 ? (
        <EmptyState
          icon={ImageIcon}
          title="Your vision board is empty"
          description="Add aspirations, optional image URLs, and link them directly to active goals."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => {
            const cat = categories.find((c) => c.id === item.category_id);
            const goal = goals.find((g) => g.id === item.goal_id);
            return (
              <Card key={item.id} className="overflow-hidden">
                {item.image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.image_url}
                    alt={item.title}
                    className="h-40 w-full object-cover border-b border-slate-800"
                  />
                ) : (
                  <div className="flex h-28 items-center justify-center border-b border-slate-800 bg-gradient-to-br from-emerald-950/50 to-slate-900">
                    <ImageIcon className="h-8 w-8 text-emerald-500/40" />
                  </div>
                )}
                <CardContent className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-100">{item.title}</h3>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7"
                      aria-label="Archive vision item"
                      onClick={() => startTransition(() => { void archiveVisionItem(item.id); })}
                    >
                      <Archive className="h-3.5 w-3.5 text-slate-500" />
                    </Button>
                  </div>
                  {item.description ? <p className="text-xs text-slate-400">{item.description}</p> : null}
                  <div className="flex flex-wrap gap-1.5">
                    {cat ? <Badge variant="teal">{cat.name}</Badge> : null}
                    {goal ? <Badge variant="default">{goal.title}</Badge> : null}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
