"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bot, Loader2, MessageCircle, Send, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type ChatMessage = {
  id: string;
  role: "assistant" | "user";
  content: string;
  quickReplies?: string[];
  bookingToken?: string | null;
  paymentRequired?: boolean;
};

const starterChips = ["Haircut tomorrow", "What are your prices?", "Kal facial available hai?"];

function newId() {
  return Math.random().toString(36).slice(2, 10);
}

function Linkified({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/[^\s]+)/g);
  return (
    <>
      {parts.map((part, index) =>
        /^https?:\/\//.test(part) ? (
          <a key={index} href={part} className="break-all font-medium underline underline-offset-2" target="_blank" rel="noreferrer">
            {part}
          </a>
        ) : (
          <span key={index}>{part}</span>
        ),
      )}
    </>
  );
}

export function ChatWidget({
  slug,
  businessName,
  brandColor,
}: {
  slug: string;
  businessName: string;
  brandColor: string;
}) {
  const [open, setOpen] = useState(false);
  const [sessionId, setSessionId] = useState<string | undefined>();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open && messages.length === 0) {
      setMessages([
        {
          id: newId(),
          role: "assistant",
          content: `Hi! I'm the ${businessName} assistant. I can check live slots, book, reschedule, or cancel — in English, हिंदी, or Hinglish. What do you need?`,
          quickReplies: starterChips,
        },
      ]);
    }
    if (open) {
      const timer = setTimeout(() => inputRef.current?.focus(), 80);
      return () => clearTimeout(timer);
    }
  }, [open, messages.length, businessName]);

  useEffect(() => {
    if (!open) return;
    const handler = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  async function send(raw: string) {
    const text = raw.trim();
    if (!text || loading) return;
    setError(null);
    setInput("");
    const userMessage: ChatMessage = { id: newId(), role: "user", content: text };
    setMessages((current) => [...current, userMessage]);
    setLoading(true);

    try {
      const response = await fetch("/api/public/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, message: text, sessionId }),
      });
      const data = (await response.json()) as {
        sessionId?: string;
        reply?: string;
        quickReplies?: string[];
        bookingToken?: string | null;
        paymentRequired?: boolean;
        error?: string;
      };
      if (!response.ok || !data.reply) {
        throw new Error(data.error ?? "The assistant could not reply.");
      }
      if (data.sessionId) setSessionId(data.sessionId);
      setMessages((current) => [
        ...current,
        {
          id: newId(),
          role: "assistant",
          content: data.reply!,
          quickReplies: data.quickReplies,
          bookingToken: data.bookingToken,
          paymentRequired: data.paymentRequired,
        },
      ]);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The assistant could not reply.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label={open ? "Close assistant" : "Chat with the booking assistant"}
        className="fixed bottom-5 right-5 z-50 flex h-14 items-center gap-2.5 rounded-full bg-ink px-4 text-cream shadow-[0_16px_40px_-12px_rgba(25,21,16,0.6)] transition-transform hover:-translate-y-0.5"
      >
        <span className="relative grid h-8 w-8 place-items-center rounded-full bg-cream/10">
          {open ? <X className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
          {!open && <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-teal ring-2 ring-ink" />}
        </span>
        <span className="hidden text-sm font-semibold sm:block">Ask the assistant</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={`${businessName} booking assistant`}
          className="fixed inset-x-3 bottom-24 z-50 mx-auto flex h-[min(70vh,540px)] w-auto max-w-[400px] flex-col overflow-hidden rounded-[22px] border bg-card shadow-[0_30px_80px_-20px_rgba(25,21,16,0.5)] sm:inset-x-auto sm:right-5 sm:w-[380px]"
        >
          <div className="flex items-center justify-between gap-3 px-4 py-3 text-white" style={{ backgroundColor: brandColor }}>
            <div className="flex items-center gap-2.5">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-white/15">
                <Sparkles className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-semibold leading-tight">{businessName} assistant</p>
                <p className="text-[10px] text-white/75">Live slots · English · हिंदी · Hinglish</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-full p-1.5 transition-colors hover:bg-white/15"
              aria-label="Close assistant"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto bg-[radial-gradient(circle_at_top,rgba(12,107,93,0.05),transparent_55%)] p-4 scroll-thin">
            {messages.map((message) => (
              <div key={message.id}>
                <div
                  className={cn(
                    "max-w-[88%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed",
                    message.role === "assistant"
                      ? "rounded-bl-md border bg-card text-foreground shadow-sm"
                      : "ml-auto rounded-br-md bg-ink text-cream",
                  )}
                >
                  <Linkified text={message.content} />
                </div>
                {message.role === "assistant" && message.bookingToken && (
                  <Button asChild size="sm" className="mt-2">
                    <Link href={`/b/${slug}/confirm/${message.bookingToken}`}>
                      {message.paymentRequired ? "Complete the deposit" : "View booking"}
                    </Link>
                  </Button>
                )}
                {message.role === "assistant" && message.quickReplies && message.quickReplies.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {message.quickReplies.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => send(chip)}
                        className="rounded-full border bg-card px-2.5 py-1 text-[11px] font-medium text-foreground/75 transition-colors hover:border-foreground/30 hover:text-foreground"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex w-fit items-center gap-1.5 rounded-2xl rounded-bl-md border bg-card px-3 py-2.5 text-xs text-muted-foreground shadow-sm">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Typing…
              </div>
            )}

            {error && (
              <p role="alert" className="rounded-xl border border-red-600/20 bg-red-600/[0.06] px-3 py-2 text-xs text-red-700">
                {error}
              </p>
            )}
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              void send(input);
            }}
            className="border-t bg-card p-3"
          >
            <div className="flex items-end gap-2">
              <input
                ref={inputRef}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="Type in English, हिंदी, or Hinglish…"
                aria-label="Message the assistant"
                className="h-10 min-w-0 flex-1 rounded-xl border bg-background px-3 text-sm outline-none placeholder:text-muted-foreground/60 focus:ring-2 focus:ring-ring"
                maxLength={1200}
              />
              <Button type="submit" size="icon" aria-label="Send message" disabled={loading || input.trim().length === 0}>
                <Send className="h-4 w-4" />
              </Button>
            </div>
            <p className="mt-1.5 flex items-center gap-1 text-[9px] text-muted-foreground">
              <MessageCircle className="h-2.5 w-2.5" /> AI assistant · answers only from this business's data
            </p>
          </form>
        </div>
      )}
    </>
  );
}
