import Link from "next/link";
import { AlertTriangle, Inbox } from "lucide-react";
import { Button } from "@/components/ui/button";

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  actionLabel,
  actionHref,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  actionLabel?: string;
  actionHref?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 bg-slate-900/30 px-6 py-10 text-center">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full border border-slate-800 bg-slate-900 text-emerald-400">
        <Icon className="h-5 w-5" />
      </div>
      <h4 className="text-sm font-semibold text-slate-100">{title}</h4>
      <p className="mt-1 max-w-sm text-xs text-slate-400">{description}</p>
      {actionLabel && actionHref ? (
        <Button asChild size="sm" variant="outline" className="mt-4">
          <Link href={actionHref}>{actionLabel}</Link>
        </Button>
      ) : null}
    </div>
  );
}

export function SupabaseSetupBanner({ moduleName }: { moduleName?: string }) {
  return (
    <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-5 text-amber-100">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
        <div className="space-y-2 text-sm">
          <p className="font-semibold text-amber-200">
            Supabase is not configured yet
            {moduleName ? ` — ${moduleName} requires a database connection` : ""}
          </p>
          <p className="text-xs leading-relaxed text-amber-100/80">
            LifeOS 2027 never shows fake production statistics. To persist your
            private workspace data, copy <code className="rounded bg-black/30 px-1.5 py-0.5">.env.example</code> to{" "}
            <code className="rounded bg-black/30 px-1.5 py-0.5">.env.local</code>, add your{" "}
            <code className="rounded bg-black/30 px-1.5 py-0.5">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
            <code className="rounded bg-black/30 px-1.5 py-0.5">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>,
            apply the migrations in <code className="rounded bg-black/30 px-1.5 py-0.5">supabase/migrations/</code>,
            and restart the dev server.
          </p>
        </div>
      </div>
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
          {title}
        </h1>
        {description ? (
          <p className="mt-1 text-sm text-slate-400">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
