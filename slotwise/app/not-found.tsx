import Link from "next/link";
import { CalendarX2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center bg-cream px-5">
      <div className="max-w-sm text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-secondary text-muted-foreground">
          <CalendarX2 className="h-6 w-6" />
        </span>
        <h1 className="display mt-4 text-3xl">This page isn't on the books.</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          The business or booking you're looking for doesn't exist, or the link has expired.
        </p>
        <div className="mt-5 flex justify-center gap-2">
          <Button asChild>
            <Link href="/">Go to SlotWise</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/b/demo-salon">Book at the demo salon</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
