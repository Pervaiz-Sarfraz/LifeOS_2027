"use client";

import { useState, useTransition } from "react";
import { Download, ShieldAlert, Sparkles } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, SelectField } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { updateProfileSettings } from "@/features/secondary/actions";
import type { AIProviderStatus } from "@/lib/ai/types";
import type { Profile } from "@/types/database";

const TIMEZONES = [
  "Asia/Karachi",
  "UTC",
  "Asia/Dubai",
  "Europe/London",
  "Europe/Berlin",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "Asia/Kolkata",
  "Asia/Singapore",
  "Australia/Sydney",
];

export function SettingsClient({
  profile,
  email,
  workspaceName,
  aiStatus,
}: {
  profile: Profile;
  email: string | null;
  workspaceName: string;
  aiStatus: AIProviderStatus;
}) {
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMsg(null);
    setError(null);
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await updateProfileSettings({
        display_name: String(fd.get("display_name") ?? ""),
        timezone: String(fd.get("timezone") ?? "Asia/Karachi"),
        ai_enabled: fd.get("ai_enabled") === "on",
        ai_include_journal: fd.get("ai_include_journal") === "on",
        ai_include_finance: fd.get("ai_include_finance") === "on",
      });
      if (!res.success) setError(res.error ?? "Failed to save settings.");
      else setMsg("Settings updated.");
    });
  }

  return (
    <div className="space-y-6">
      {error ? <div role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">{error}</div> : null}
      {msg ? <div role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">{msg}</div> : null}

      <Card>
        <CardHeader>
          <CardTitle>Profile & Timezone</CardTitle>
          <CardDescription>
            Workspace: {workspaceName} {email ? `· ${email}` : ""}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="s-name">Display name</Label>
                <Input id="s-name" name="display_name" defaultValue={profile.display_name ?? ""} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="s-tz">Timezone (used for daily reports)</Label>
                <SelectField id="s-tz" name="timezone" defaultValue={profile.timezone}>
                  {TIMEZONES.map((tz) => <option key={tz} value={tz}>{tz}</option>)}
                </SelectField>
              </div>
            </div>

            <div className="space-y-2.5 rounded-lg border border-slate-800 bg-slate-900/40 p-4 text-xs text-slate-300">
              <p className="flex items-center gap-2 font-medium text-slate-100">
                <Sparkles className="h-4 w-4 text-emerald-400" /> AI Privacy Preferences
              </p>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" name="ai_enabled" defaultChecked={profile.ai_enabled} className="h-4 w-4 accent-emerald-500" />
                Enable AI assistant features when configured on the server
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" name="ai_include_journal" defaultChecked={profile.ai_include_journal} className="h-4 w-4 accent-emerald-500" />
                Allow explicitly selected journal text in AI requests (off by default)
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" name="ai_include_finance" defaultChecked={profile.ai_include_finance} className="h-4 w-4 accent-emerald-500" />
                Allow explicitly selected finance context in AI requests (off by default)
              </label>
            </div>

            <div className="flex justify-end">
              <Button type="submit" size="sm" disabled={pending}>Save Settings</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>AI Provider Status</CardTitle>
          <CardDescription>Server-side configuration (secrets are never exposed to the browser)</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="text-slate-300">{aiStatus.message}</span>
          <Badge variant={aiStatus.configured ? "default" : "amber"}>
            {aiStatus.provider} {aiStatus.model ? `· ${aiStatus.model}` : ""}
          </Badge>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Data Ownership & Export</CardTitle>
          <CardDescription>Download a complete JSON export of your own private workspace</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-400">
            Exports only records scoped to your active workspace membership.
          </p>
          <Button asChild size="sm" variant="outline">
            <a href="/api/export">
              <Download className="h-3.5 w-3.5" /> Export Workspace JSON
            </a>
          </Button>
        </CardContent>
      </Card>

      <Card className="border-rose-500/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-rose-300">
            <ShieldAlert className="h-4 w-4" /> Account Deletion
          </CardTitle>
          <CardDescription>Safe deletion procedure for Supabase Auth + PostgreSQL</CardDescription>
        </CardHeader>
        <CardContent className="text-xs leading-relaxed text-slate-400">
          For security, deleting a Supabase Auth user requires trusted server-side admin access
          (<code className="text-slate-200">SUPABASE_SERVICE_ROLE_KEY</code>) or removal directly from
          the Supabase Dashboard → Authentication → Users. Before deleting, export your workspace JSON above.
          See <code className="text-slate-200">docs/SECURITY.md</code> for complete deletion instructions.
        </CardContent>
      </Card>
    </div>
  );
}
