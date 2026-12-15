"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";
import { KeyRound, Loader2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function SecurityForm() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/dashboard/security/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      const data = (await response.json()) as {
        error?: string;
        details?: { message?: string }[];
      };
      if (!response.ok) {
        throw new Error(data.details?.[0]?.message ?? data.error ?? "Could not change your password.");
      }
      await signOut({ callbackUrl: "/login?passwordChanged=1" });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not change your password.");
      setSaving(false);
    }
  }

  return (
    <Card className="p-5">
      <div className="flex items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-secondary text-foreground">
          <KeyRound className="h-4 w-4" />
        </span>
        <div>
          <h2 className="text-sm font-semibold">Security</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Change the password for your owner account. Other devices are signed out immediately.
          </p>
        </div>
      </div>

      <form onSubmit={submit} className="mt-5 grid gap-3 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="security-current">Current password</Label>
          <Input
            id="security-current"
            type="password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="security-new">New password</Label>
          <Input
            id="security-new"
            type="password"
            autoComplete="new-password"
            minLength={10}
            maxLength={72}
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            required
          />
          <p className="text-[10px] text-muted-foreground">At least 10 characters.</p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="security-confirm">Confirm new password</Label>
          <Input
            id="security-confirm"
            type="password"
            autoComplete="new-password"
            minLength={10}
            maxLength={72}
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            required
          />
        </div>

        {error && (
          <p role="alert" className="rounded-xl border border-red-600/20 bg-red-600/[0.06] px-3 py-2 text-xs font-medium text-red-700 sm:col-span-3">
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
          <Button type="submit" disabled={saving} data-testid="change-password-submit">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <><ShieldCheck className="h-4 w-4" /> Update password</>}
          </Button>
          <p className="text-[10px] text-muted-foreground">
            You will be asked to sign in again with the new password.
          </p>
        </div>
      </form>
    </Card>
  );
}
