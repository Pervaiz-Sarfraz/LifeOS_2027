"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  LayoutDashboard,
  Sun,
  Target,
  CheckSquare,
  Flame,
  Timer,
  BookOpen,
  Sparkles,
  Image as ImageIcon,
  Wallet,
  CalendarDays,
  BarChart3,
  ClipboardCheck,
  Settings,
  Menu,
  X,
  LogOut,
  Plus,
  Compass,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { PwaRegister } from "./pwa-register";

export interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  group: "core" | "growth" | "system";
}

export const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, group: "core" },
  { label: "My Day", href: "/my-day", icon: Sun, group: "core" },
  { label: "Goals", href: "/goals", icon: Target, group: "core" },
  { label: "Tasks", href: "/tasks", icon: CheckSquare, group: "core" },
  { label: "Habits", href: "/habits", icon: Flame, group: "core" },
  { label: "Focus Room", href: "/focus", icon: Timer, group: "core" },
  { label: "Journal", href: "/journal", icon: BookOpen, group: "core" },
  { label: "AI Tracker", href: "/ai-tracker", icon: Sparkles, group: "core" },
  { label: "Vision Board", href: "/vision-board", icon: ImageIcon, group: "growth" },
  { label: "Finance", href: "/finance", icon: Wallet, group: "growth" },
  { label: "Calendar", href: "/calendar", icon: CalendarDays, group: "growth" },
  { label: "Analytics", href: "/analytics", icon: BarChart3, group: "growth" },
  { label: "Reviews", href: "/reviews", icon: ClipboardCheck, group: "growth" },
  { label: "Settings", href: "/settings", icon: Settings, group: "system" },
];

const MOBILE_TABS = [
  { label: "Home", href: "/dashboard", icon: LayoutDashboard },
  { label: "My Day", href: "/my-day", icon: Sun },
  { label: "Tasks", href: "/tasks", icon: CheckSquare },
  { label: "AI", href: "/ai-tracker", icon: Sparkles },
  { label: "Habits", href: "/habits", icon: Flame },
];

export function AppShell({
  children,
  displayName,
  timezone,
  isConfigured,
}: {
  children: React.ReactNode;
  displayName: string | null;
  timezone: string;
  isConfigured: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const renderLinks = (onNavigate?: () => void) => (
    <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Main Navigation">
      {(["core", "growth", "system"] as const).map((group) => {
        const items = NAV_ITEMS.filter((item) => item.group === group);
        const label =
          group === "core" ? "Core OS" : group === "growth" ? "Growth & Review" : "System";
        return (
          <div key={group} className="space-y-1">
            <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#6d7669]">
              {label}
            </p>
            {items.map((item) => {
              const Icon = item.icon;
              const active =
                pathname === item.href ||
                (item.href !== "/dashboard" && pathname.startsWith(item.href + "/"));
              const isAI = item.href === "/ai-tracker";
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  className={cn(
                    "flex items-center justify-between gap-2 rounded-full px-3 py-2 text-sm font-medium transition-all",
                    active
                      ? "bg-[#c7f042] text-[#0c0e09] shadow-[0_6px_18px_-8px_rgba(199,240,66,0.65)]"
                      : "text-[#aeb7a9] hover:bg-[#1a1e19] hover:text-[#f3f5f0]"
                  )}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={cn(
                        "h-4 w-4 shrink-0",
                        active
                          ? "text-[#0c0e09]"
                          : isAI
                          ? "text-[#c7f042]"
                          : "text-[#747d70]"
                      )}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {isAI && !active ? (
                    <span
                      aria-hidden="true"
                      className="rounded-full bg-[#c7f042]/18 px-1.5 py-0.5 text-[9px] font-semibold text-[#c7f042]"
                    >
                      AI
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </div>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen lime-obsidian-canvas text-[#f3f5f0]">
      {/* Desktop persistent left sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-white/8 bg-[#101210]/95 backdrop-blur-md lg:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-white/8 px-4">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#c7f042] text-[#0c0e09] shadow-[0_4px_16px_-4px_rgba(199,240,66,0.6)]">
            <Compass className="h-4 w-4" />
          </div>
          <div className="leading-tight">
            <span className="block font-display text-sm font-semibold tracking-tight text-[#f3f5f0]">
              LifeOS 2027
            </span>
            <span className="block text-[10px] text-[#7f887b]">{timezone}</span>
          </div>
        </div>

        {renderLinks()}

        <div className="border-t border-white/8 p-3">
          <div className="mb-2 flex items-center justify-between rounded-xl border border-white/8 bg-[#161916] px-3 py-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-[#f3f5f0]">
                {displayName || (isConfigured ? "Personal Workspace" : "Setup Pending")}
              </p>
              <p className="truncate text-[10px] text-[#c7f042]/90">
                {isConfigured ? "Private Workspace" : "Configure Supabase"}
              </p>
            </div>
          </div>
          {isConfigured ? (
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center justify-center gap-2 rounded-full border border-white/10 px-3 py-1.5 text-xs font-medium text-[#aeb7a9] transition-colors hover:border-[#c7f042]/40 hover:bg-[#1c201b] hover:text-[#f3f5f0] cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          ) : null}
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-white/8 bg-[#101210]/95 px-4 backdrop-blur lg:hidden">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            aria-label="Open menu"
            onClick={() => setMobileOpen(true)}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 text-[#e2e7df] hover:bg-[#1c201b]"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="font-display text-sm font-semibold text-[#f3f5f0]">LifeOS 2027</span>
        </div>
        <Link
          href="/ai-tracker"
          className="inline-flex h-8 items-center gap-1 rounded-full bg-[#c7f042] px-3 text-xs font-semibold text-[#0c0e09]"
        >
          <Plus className="h-3.5 w-3.5" />
          AI Capture
        </Link>
      </header>

      {/* Mobile slide-over drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/78 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-white/10 bg-[#101210]">
            <div className="flex h-14 items-center justify-between border-b border-white/8 px-4">
              <span className="font-display text-sm font-semibold text-[#f3f5f0]">LifeOS 2027</span>
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setMobileOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#9da698] hover:bg-[#1c201b] hover:text-[#f3f5f0]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderLinks(() => setMobileOpen(false))}
            {isConfigured ? (
              <div className="border-t border-white/8 p-3">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center justify-center gap-2 rounded-full border border-white/12 px-3 py-2 text-xs font-medium text-[#e2e7df] hover:bg-[#1c201b]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out
                </button>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Main Content */}
      <main className="min-h-screen pb-20 lg:pl-60 lg:pb-8">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </div>
      </main>

      {/* Mobile bottom navigation */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed inset-x-0 bottom-0 z-30 flex h-16 items-center justify-around border-t border-white/8 bg-[#101210]/95 backdrop-blur lg:hidden"
      >
        {MOBILE_TABS.map((tab) => {
          const Icon = tab.icon;
          const active =
            pathname === tab.href ||
            (tab.href !== "/dashboard" && pathname.startsWith(tab.href + "/"));
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={cn(
                "flex min-w-[56px] flex-col items-center justify-center gap-1 rounded-lg px-2 py-1 text-[10px] font-medium transition-colors",
                active ? "text-[#c7f042]" : "text-[#747d70] hover:text-[#e2e7df]"
              )}
            >
              <Icon className="h-5 w-5" />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </nav>

      <PwaRegister />
    </div>
  );
}
