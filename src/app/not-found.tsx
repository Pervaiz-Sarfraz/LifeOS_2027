import Link from "next/link";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#06090f] px-4 text-center text-slate-100">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
        <Compass className="h-6 w-6" />
      </div>
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="mt-2 max-w-sm text-sm text-slate-400">
        The page you requested does not exist in LifeOS 2027.
      </p>
      <Button asChild className="mt-6">
        <Link href="/dashboard">Return to Dashboard</Link>
      </Button>
    </div>
  );
}
