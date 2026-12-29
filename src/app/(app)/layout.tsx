import { AppShell } from "@/components/layout/app-shell";
import { requirePageWorkspaceContext } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/env";
import { DEFAULT_TIMEZONE } from "@/lib/date-utils";

export default async function ProtectedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const configured = isSupabaseConfigured();
  const ctx = await requirePageWorkspaceContext();

  return (
    <AppShell
      displayName={ctx?.profile.display_name ?? null}
      timezone={ctx?.timezone ?? DEFAULT_TIMEZONE}
      isConfigured={configured}
    >
      {children}
    </AppShell>
  );
}
