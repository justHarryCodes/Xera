"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowLeft, CalendarCheck, LoaderCircle, SendHorizontal } from "lucide-react";
import { Avatar, cx } from "@/components/ui";
import { clockTime } from "@/lib/format";
import { sendMessage } from "../actions";

type Msg = { id: string; senderId: string; body: string; kind: "TEXT" | "SYSTEM"; bookingId: string | null; createdAt: string };
type Other = { id: string; name: string; avatarUrl: string | null; role: string | null; profileHref: string | null };

const POLL_MS = 4000;

const dayLabel = (iso: string) =>
  new Intl.DateTimeFormat("en-NG", { weekday: "short", day: "numeric", month: "short", timeZone: "Africa/Lagos" }).format(new Date(iso));

export function Thread({ conversationId, meId, other, initial }: { conversationId: string; meId: string; other: Other; initial: Msg[] }) {
  const [messages, setMessages] = useState<Msg[]>(initial);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, startSending] = useTransition();
  const scroller = useRef<HTMLDivElement>(null);
  const lastAt = useRef(initial.at(-1)?.createdAt);

  const merge = useCallback((incoming: Msg[]) => {
    if (!incoming.length) return;
    setMessages((cur) => {
      const seen = new Set(cur.map((m) => m.id));
      const next = [...cur, ...incoming.filter((m) => !seen.has(m.id))];
      lastAt.current = next.at(-1)?.createdAt;
      return next;
    });
  }, []);

  // Poll for new messages while the tab is visible.
  useEffect(() => {
    let stopped = false;
    const tick = async () => {
      if (document.visibilityState !== "visible") return;
      const q = lastAt.current ? `?after=${encodeURIComponent(lastAt.current)}` : "";
      try {
        const res = await fetch(`/api/messages/${conversationId}${q}`, { cache: "no-store" });
        if (res.ok && !stopped) merge((await res.json()).messages as Msg[]);
      } catch {
        /* offline: try again next tick */
      }
    };
    const timer = setInterval(tick, POLL_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [conversationId, merge]);

  // Keep the newest message in view.
  useLayoutEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [messages.length]);

  function send() {
    const body = draft.trim();
    if (!body || sending) return;
    setError(null);
    startSending(async () => {
      const res = await sendMessage(conversationId, body);
      if (res.ok) {
        setDraft("");
        merge([{ ...res.message, createdAt: new Date(res.message.createdAt).toISOString() }]);
      } else setError(res.error);
    });
  }

  return (
    <div className="container-page flex h-[calc(100dvh-4.5rem-5.5rem)] max-w-3xl flex-col py-3 sm:py-5 md:h-[calc(100dvh-4.5rem-2rem)] lg:h-[calc(100dvh-5rem-2rem)]">
      <div className="flex shrink-0 items-center gap-3 border border-line bg-white px-3 py-2.5">
        <Link href="/messages" className="btn-ghost h-9 w-9 px-0" aria-label="Back to messages">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <Avatar name={other.name} src={other.avatarUrl} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{other.name}</p>
          {other.profileHref && <Link href={other.profileHref} className="text-xs font-medium text-brand-700 hover:underline">View profile</Link>}
        </div>
      </div>

      <div ref={scroller} className="flex-1 space-y-1.5 overflow-y-auto overscroll-contain border-x border-line bg-sand/40 px-3 py-4">
        {messages.length === 0 && <p className="py-10 text-center text-sm text-stone-500">Say hello to {other.name}.</p>}
        {messages.map((m, i) => {
          const newDay = i === 0 || dayLabel(messages[i - 1].createdAt) !== dayLabel(m.createdAt);
          return (
            <div key={m.id}>
              {newDay && <p className="my-3 text-center text-[11px] font-semibold text-stone-400">{dayLabel(m.createdAt)}</p>}
              {m.kind === "SYSTEM" ? (
                <div className="my-2 flex justify-center">
                  <Link
                    href={m.bookingId ? `/bookings/${m.bookingId}` : "/bookings"}
                    className="inline-flex max-w-[90%] items-center gap-1.5 border border-brand-200 bg-brand-50 px-3 py-1.5 text-xs font-medium text-brand-800 hover:border-brand-400"
                  >
                    <CalendarCheck className="h-3.5 w-3.5 shrink-0" />
                    <span>{m.body}</span>
                  </Link>
                </div>
              ) : (
                <div className={cx("flex", m.senderId === meId ? "justify-end" : "justify-start")}>
                  <div
                    className={cx(
                      "max-w-[80%] px-3 py-2 text-sm leading-relaxed whitespace-pre-wrap break-words",
                      m.senderId === meId ? "rounded-2xl rounded-br-sm bg-ink text-white" : "rounded-2xl rounded-bl-sm border border-line bg-white text-ink",
                    )}
                  >
                    {m.body}
                    <span className={cx("ml-2 align-bottom text-[10px]", m.senderId === meId ? "text-white/60" : "text-stone-400")}>{clockTime(m.createdAt)}</span>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
        className="shrink-0 border border-line bg-white p-2"
      >
        {error && <p role="alert" className="px-2 pb-1.5 text-xs text-red-600">{error}</p>}
        <div className="flex items-end gap-2">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            rows={1}
            maxLength={2000}
            placeholder={`Message ${other.name}`}
            aria-label="Message"
            className="max-h-32 min-h-11 flex-1 resize-none bg-transparent px-2 py-2.5 text-[15px] outline-none [field-sizing:content] placeholder:text-stone-400"
          />
          <button type="submit" disabled={!draft.trim() || sending} className="btn h-11 w-11 shrink-0 rounded-full px-0 disabled:opacity-40" aria-label="Send">
            {sending ? <LoaderCircle className="h-5 w-5 animate-spin" /> : <SendHorizontal className="h-5 w-5" />}
          </button>
        </div>
      </form>
    </div>
  );
}
