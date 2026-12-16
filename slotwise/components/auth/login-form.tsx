"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { ArrowRight, Loader2, LockKeyhole, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const demoAccounts = [
  { label: "Salon demo", email: "owner@demo-salon.test", password: "demo1234" },
  { label: "Clinic demo", email: "owner@demo-clinic.test", password: "demo1234" },
];

export function LoginForm({
  callbackUrl,
  demoMode,
  supportEmail,
  passwordChanged,
}: {
  callbackUrl: string;
  demoMode: boolean;
  supportEmail: string;
  passwordChanged: boolean;
}) {
  const router = useRouter();
  const [email, setEmail] = useState(demoMode ? "owner@demo-salon.test" : "");
  const [password, setPassword] = useState(demoMode ? "demo1234" : "");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
        callbackUrl,
      });
      if (!result || result.error) {
        setError(
          demoMode
            ? "That email and password did not match. Try a demo account below."
            : "That email and password did not match.",
        );
        setLoading(false);
        return;
      }
      router.push(result.url ?? callbackUrl);
      router.refresh();
    } catch {
      setError("Sign-in failed. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-sm">
      <div className="mb-7">
        <h1 className="display text-3xl">Welcome back.</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Sign in to see today's calendar, customers, and numbers.
        </p>
      </div>

      {passwordChanged && (
        <p
          role="status"
          className="mb-5 rounded-xl border border-teal/25 bg-teal/[0.06] px-3 py-2 text-xs font-medium text-teal"
        >
          Password changed. Sign in again with your new password.
        </p>
      )}

      {demoMode && (
        <div className="mb-5 grid grid-cols-2 gap-2">
          {demoAccounts.map((account) => (
            <Button
              key={account.email}
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setEmail(account.email);
                setPassword(account.password);
                setError(null);
              }}
            >
              {account.label}
            </Button>
          ))}
        </div>
      )}

      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="pl-9"
              placeholder="owner@business.test"
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            {demoMode && <span className="text-[11px] text-muted-foreground">Demo: demo1234</span>}
          </div>
          <div className="relative">
            <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="pl-9"
              placeholder="••••••••"
            />
          </div>
        </div>

        {error && (
          <p role="alert" className="rounded-xl border border-red-600/20 bg-red-600/[0.06] px-3 py-2 text-xs font-medium text-red-700">
            {error}
          </p>
        )}

        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Sign in <ArrowRight className="h-4 w-4" /></>}
        </Button>
      </form>

      <p className="mt-6 text-center text-[11px] leading-relaxed text-muted-foreground">
        {demoMode ? (
          "Credentials are seeded for the demo. There is no self-serve signup in this build."
        ) : (
          <>
            Access is created during onboarding. Forgot your password?{" "}
            <a href={`mailto:${supportEmail}`} className="font-medium text-foreground hover:underline">
              {supportEmail}
            </a>
          </>
        )}
      </p>
    </div>
  );
}
