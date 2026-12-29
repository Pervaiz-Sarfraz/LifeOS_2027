"use client";

import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function AppSegmentError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <Card className="mx-auto mt-10 max-w-md border-rose-500/25">
      <CardContent className="flex flex-col items-center p-8 text-center">
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-rose-500/10 text-rose-400">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <h2 className="text-base font-semibold text-slate-100">
          Could not load this view
        </h2>
        <p className="mt-1.5 text-xs text-slate-400">
          Please check your connection and try again.
        </p>
        <Button size="sm" className="mt-4" onClick={() => reset()}>
          Retry
        </Button>
      </CardContent>
    </Card>
  );
}
