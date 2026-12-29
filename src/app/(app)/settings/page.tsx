import { PageHeader, SupabaseSetupBanner } from "@/components/ui/empty-state";
import { requirePageWorkspaceContext } from "@/lib/auth/session";
import { getConfiguredAIStatus } from "@/lib/ai";
import { SettingsClient } from "./settings-client";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const ctx = await requirePageWorkspaceContext();
  if (!ctx) {
    return (
      <div>
        <PageHeader title="Settings" description="Profile, timezone, AI privacy, and data ownership." />
        <SupabaseSetupBanner moduleName="Settings" />
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Settings" description="Manage your profile, timezone, privacy controls, and exports." />
      <SettingsClient
        profile={ctx.profile}
        email={ctx.email}
        workspaceName={ctx.workspace.name}
        aiStatus={getConfiguredAIStatus()}
      />
    </div>
  );
}
