import { Clock3 } from "lucide-react";

export function SetupIncomplete() {
  return (
    <main className="grid min-h-screen place-items-center bg-cream px-5">
      <div className="max-w-sm text-center">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-ink text-cream">
          <Clock3 className="h-5 w-5" />
        </span>
        <h1 className="display mt-5 text-3xl">This booking page isn&apos;t ready yet.</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          We&apos;re finishing the setup. Please check back shortly, or contact the business directly.
        </p>
      </div>
    </main>
  );
}
