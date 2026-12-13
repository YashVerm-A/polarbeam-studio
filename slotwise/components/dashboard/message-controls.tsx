"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Play, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function MessageControls() {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);

  async function run(action: "due" | "winback") {
    setBusy(action);
    try {
      const response = await fetch("/api/dashboard/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = (await response.json()) as {
        error?: string;
        processed?: number;
        sent?: number;
        failed?: number;
        skipped?: number;
        queued?: number;
      };
      if (!response.ok) throw new Error(data.error ?? "Could not run the message queue.");
      if (action === "winback") {
        toast.success(`Win-back queued for ${data.queued ?? 0} customers · ${data.sent ?? 0} dispatched`);
      } else {
        toast.success(
          `Processed ${data.processed ?? 0} due messages · ${data.sent ?? 0} sent · ${data.skipped ?? 0} skipped`,
        );
      }
      router.refresh();
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Could not run the message queue.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" onClick={() => run("due")} disabled={busy !== null}>
        {busy === "due" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
        Send due now
      </Button>
      <Button size="sm" variant="outline" onClick={() => run("winback")} disabled={busy !== null}>
        {busy === "winback" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />}
        Queue win-backs
      </Button>
    </div>
  );
}
