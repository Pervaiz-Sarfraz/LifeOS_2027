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
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/12 bg-[#101210]/70 px-5 py-8 text-center">
      <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-[#1a1e19] text-[#c7f042]">
        <Icon className="h-4.5 w-4.5" />
      </div>
      <h4 className="font-display text-sm font-medium text-[#f3f5f0]">{title}</h4>
      <p className="mt-1 max-w-sm text-xs text-[#9da698]">{description}</p>
      {actionLabel && actionHref ? (
        <Button asChild size="sm" variant="outline" className="mt-3.5">
          <Link href={actionHref}>{actionLabel}</Link>
        </Button>
      ) : null}
    </div>
  );
}

export function SupabaseSetupBanner({ moduleName }: { moduleName?: string }) {
  return (
    <div className="rounded-xl border border-[#c7f042]/30 bg-[#c7f042]/8 p-5 text-[#e6efc8]">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#c7f042]" />
        <div className="space-y-2 text-sm">
          <p className="font-medium text-[#d8f778]">
            Supabase is not configured yet
            {moduleName ? ` — ${moduleName} requires a database connection` : ""}
          </p>
          <p className="text-xs leading-relaxed text-[#cfd9b6]">
            LifeOS 2027 never shows fake production statistics. To persist your
            private workspace data, copy <code className="rounded bg-black/35 px-1.5 py-0.5">.env.example</code> to{" "}
            <code className="rounded bg-black/35 px-1.5 py-0.5">.env.local</code>, add your{" "}
            <code className="rounded bg-black/35 px-1.5 py-0.5">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
            <code className="rounded bg-black/35 px-1.5 py-0.5">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>,
            apply the migrations in <code className="rounded bg-black/35 px-1.5 py-0.5">supabase/migrations/</code>,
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
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="font-display text-2xl font-medium tracking-tight text-[#f3f5f0]">
          {title}
        </h1>
        {description ? (
          <p className="mt-1 text-xs text-[#9da698]">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
