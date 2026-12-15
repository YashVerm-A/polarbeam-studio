"use client";

import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="grid min-h-screen place-items-center bg-cream px-5">
      <div className="max-w-sm text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-secondary text-muted-foreground">
          <AlertTriangle className="h-6 w-6" />
        </span>
        <h1 className="display mt-4 text-3xl">Something went wrong.</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          The page ran into an unexpected error. Try again, or head back home.
        </p>
        <div className="mt-5 flex justify-center gap-2">
          <Button type="button" onClick={() => reset()}>
            Try again
          </Button>
          <Button asChild variant="outline">
            <Link href="/">Go home</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
