"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Bot, CheckCheck, Loader2, MessageCircle, Send, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Bubble = {
  id: string;
  from: "customer" | "assistant" | "system";
  text: string;
  status?: string;
  bookingToken?: string | null;
  paymentRequired?: boolean;
};

const STARTERS = [
  "Hi",
  "Kal shaam 4 baje haircut available hai?",
  "What are your prices?",
  "Reschedule my appointment",
  "Talk to a human",
];

export function WhatsAppSimulator({ defaultPhone, slug }: { defaultPhone: string; slug: string }) {
  const [phone, setPhone] = useState(defaultPhone);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const counter = useRef(0);

  function add(bubble: Omit<Bubble, "id">) {
    counter.current += 1;
    setBubbles((current) => [...current, { ...bubble, id: `b_${counter.current}` }]);
  }

  async function send(raw: string) {
    const text = raw.trim();
    if (!text || busy) return;
    setInput("");
    setError(null);
    setBusy(true);
    add({ from: "customer", text });
    try {
      const response = await fetch("/api/dashboard/whatsapp/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, message: text }),
      });
      const data = (await response.json()) as {
        reply?: string;
        status?: string;
        handedOff?: boolean;
        error?: string;
        bookingToken?: string | null;
        paymentRequired?: boolean;
      };
      if (!response.ok || !data.reply) throw new Error(data.error ?? "The assistant could not reply.");
      add({
        from: "assistant",
        text: data.reply,
        status: data.status,
        bookingToken: data.bookingToken,
        paymentRequired: data.paymentRequired,
      });
      if (data.handedOff) {
        add({ from: "system", text: "Handed off to a human — the team would reply here in live mode." });
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The assistant could not reply.");
    } finally {
      setBusy(false);
      requestAnimationFrame(() => {
        scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
      });
    }
  }

  return (
    <div className="overflow-hidden rounded-[26px] border bg-[#E7DFD2] shadow-[0_24px_70px_-30px_rgba(25,21,16,0.45)]">
      <div className="flex items-center gap-3 bg-[#075E54] px-4 py-3 text-white">
        <span className="grid h-9 w-9 place-items-center rounded-full bg-white/15">
          <Bot className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold leading-tight">Business assistant</p>
          <p className="text-[10px] text-white/70">WhatsApp Cloud API · mock mode · online</p>
        </div>
        <label className="flex items-center gap-1.5 rounded-full bg-white/10 px-2 py-1 text-[10px]">
          <span className="text-white/60">From</span>
          <input
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            aria-label="Customer phone number"
            className="w-[88px] bg-transparent font-medium text-white outline-none"
          />
        </label>
      </div>

      <div
        ref={scrollRef}
        className="h-[min(54vh,480px)] space-y-2 overflow-y-auto p-4 scroll-thin"
        style={{ backgroundImage: "radial-gradient(circle at 20% 10%, rgba(255,255,255,0.5), transparent 40%)" }}
      >
        <div className="mx-auto w-fit rounded-lg bg-[#FFF3C4] px-3 py-1.5 text-center text-[10px] leading-relaxed text-[#6b5b20] shadow-sm">
          This is a simulator. Messages go through the real inbound pipeline, message log, AI tools, and mock WhatsApp sender.
        </div>

        {bubbles.length === 0 && (
          <div className="rounded-xl border border-dashed border-ink/15 bg-white/50 p-4 text-center">
            <Sparkles className="mx-auto h-5 w-5 text-clay" />
            <p className="mt-2 text-xs font-semibold">Start a conversation</p>
            <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">
              Try Hinglish. The assistant checks live slots, quotes real prices, and creates a booking with a payment link.
            </p>
            <div className="mt-3 flex flex-wrap justify-center gap-1.5">
              {STARTERS.map((starter) => (
                <button
                  key={starter}
                  type="button"
                  onClick={() => void send(starter)}
                  className="rounded-full border bg-white px-2.5 py-1 text-[10px] font-medium hover:bg-secondary"
                >
                  {starter}
                </button>
              ))}
            </div>
          </div>
        )}

        {bubbles.map((bubble) => {
          if (bubble.from === "system") {
            return (
              <p key={bubble.id} className="mx-auto w-fit rounded-lg bg-white/70 px-3 py-1.5 text-center text-[10px] text-muted-foreground">
                {bubble.text}
              </p>
            );
          }
          const mine = bubble.from === "customer";
          return (
            <div key={bubble.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
              <div
                className={cn(
                  "max-w-[82%] whitespace-pre-line rounded-xl px-3 py-2 text-[12.5px] leading-relaxed shadow-sm",
                  mine ? "rounded-br-sm bg-[#D9FDD3] text-[#111b21]" : "rounded-bl-sm bg-white text-[#111b21]",
                )}
              >
                {bubble.text}
                <div className="mt-1 flex items-center justify-end gap-1 text-[9px] text-[#667781]">
                  {bubble.status && <span className="uppercase tracking-wide">{bubble.status}</span>}
                  <CheckCheck className="h-3 w-3 text-[#53BDEB]" />
                </div>
                {!mine && bubble.bookingToken && (
                  <Link
                    href={`/b/${slug}/confirm/${bubble.bookingToken}`}
                    className="mt-1.5 block rounded-lg bg-[#075E54]/10 px-2 py-1.5 text-center text-[11px] font-semibold text-[#075E54] underline-offset-2 hover:underline"
                  >
                    {bubble.paymentRequired ? "Open payment link" : "View booking"}
                  </Link>
                )}
              </div>
            </div>
          );
        })}

        {busy && (
          <div className="flex justify-start">
            <div className="flex items-center gap-1.5 rounded-xl rounded-bl-sm bg-white px-3 py-2 text-[11px] text-muted-foreground shadow-sm">
              <Loader2 className="h-3 w-3 animate-spin" /> typing…
            </div>
          </div>
        )}
      </div>

      {error && (
        <p role="alert" className="border-t border-red-600/20 bg-red-50 px-4 py-2 text-[11px] font-medium text-red-700">{error}</p>
      )}

      <form
        onSubmit={(event) => {
          event.preventDefault();
          void send(input);
        }}
        className="flex items-center gap-2 border-t bg-[#F0F2F5] p-2.5"
      >
        <input
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Type a WhatsApp message…"
          aria-label="WhatsApp message"
          maxLength={1200}
          className="h-10 min-w-0 flex-1 rounded-full border bg-white px-4 text-sm outline-none placeholder:text-muted-foreground/60 focus:ring-2 focus:ring-[#075E54]/30"
        />
        <Button
          type="submit"
          size="icon"
          disabled={busy || input.trim().length === 0}
          aria-label="Send WhatsApp message"
          className="rounded-full bg-[#075E54] hover:bg-[#064B43]"
        >
          <Send className="h-4 w-4" />
        </Button>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-2 bg-white/60 px-4 py-2 text-[9px] text-muted-foreground">
        <span className="inline-flex items-center gap-1"><ShieldCheck className="h-2.5 w-2.5 text-teal" /> Live slots · real prices · policy applied</span>
        <button
          type="button"
          onClick={() => setBubbles([])}
          className="inline-flex items-center gap-1 hover:text-foreground"
        >
          <MessageCircle className="h-2.5 w-2.5" /> Clear transcript
        </button>
      </div>
    </div>
  );
}
