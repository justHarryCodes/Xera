"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { BadgeCheck, Bell, CalendarCheck, ExternalLink, MessageSquare, Send, Sparkles, Star, Tag, TrendingDown, X } from "lucide-react";
import { openThread, sendMessage, type QuickThread } from "@/app/messages/actions";
import { shortTime } from "@/lib/format";
import { Avatar, cx } from "./ui";

/** The column itself: desktop only (xl+), hidden on the home page and on Messages (which already shows the inbox). */
export function RailFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "/";
  if (pathname === "/" || pathname.startsWith("/messages")) return null;
  return (
    <aside className="hidden w-96 shrink-0 border-l border-line bg-white xl:block">
      <div className="sticky top-20 h-[calc(100dvh-5rem)]">{children}</div>
    </aside>
  );
}

const Head = ({ icon: Icon, title, href, count }: { icon: typeof Bell; title: string; href: string; count?: number }) => (
  <div className="flex items-center justify-between px-4 pt-4 pb-2">
    <h2 className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-stone-500 uppercase">
      <Icon className="h-3.5 w-3.5" /> {title}
      {!!count && <span className="rounded-full bg-brand-600 px-1.5 text-[10px] text-white">{count}</span>}
    </h2>
    <Link href={href} className="text-[12px] font-semibold text-brand-700 hover:underline">See all</Link>
  </div>
);

/* ── Signed in: messages (65%) · gap (5%) · notifications (30%) ── */

type Convo = { id: string; name: string; avatar: string | null; unread: number; last: string; mine: boolean; at: string };
type Note = { id: string; kind: string; title: string; body: string | null; read: boolean; at: string };

const NOTE_ICON: Record<string, typeof Bell> = {
  MESSAGE: MessageSquare, BOOKING: CalendarCheck, REVIEW: Star, OPPORTUNITY: Sparkles, PRICE_DROP: TrendingDown, CHEAPER_NEARBY: Tag,
};

export function MemberRail({ me, conversations, notifications }: { me: string; conversations: Convo[]; notifications: Note[] }) {
  const [open, setOpen] = useState<Convo | null>(null);
  const router = useRouter();
  const unreadMsgs = conversations.reduce((s, c) => s + c.unread, 0);
  const unreadNotes = notifications.filter((n) => !n.read && n.kind !== "MESSAGE").length;

  // Keep the column fresh while the page stays open.
  useEffect(() => {
    const t = setInterval(() => document.visibilityState === "visible" && router.refresh(), 60_000);
    return () => clearInterval(t);
  }, [router]);

  return (
    <div className="flex h-full flex-col">
      <section className="flex h-[65%] min-h-0 flex-col" aria-label="Recent messages">
        <Head icon={MessageSquare} title="Recent messages" href="/messages" count={unreadMsgs} />
        {conversations.length ? (
          <ul className="no-scrollbar min-h-0 flex-1 overflow-y-auto">
            {conversations.map((c) => (
              <li key={c.id}>
                <button type="button" onClick={() => setOpen(c)} className="flex w-full items-center gap-2.5 px-4 py-2 text-left transition hover:bg-sand">
                  <Avatar name={c.name} src={c.avatar} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className={cx("truncate text-[13px]", c.unread ? "font-bold" : "font-medium")}>{c.name}</span>
                      <span className="shrink-0 text-[10px] text-stone-400">{shortTime(c.at)}</span>
                    </span>
                    <span className={cx("block truncate text-[12px]", c.unread ? "font-medium text-ink" : "text-stone-500")}>
                      {c.mine && "You: "}{c.last}
                    </span>
                  </span>
                  {!!c.unread && <span className="h-2 w-2 shrink-0 rounded-full bg-brand-600" aria-label={`${c.unread} unread`} />}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-4 text-[13px] text-stone-500">No messages yet. Use Message on any profile to start a chat.</p>
        )}
      </section>

      <div className="h-[5%] shrink-0 border-b border-line" aria-hidden />

      <section className="flex h-[30%] min-h-0 flex-col" aria-label="Recent notifications">
        <Head icon={Bell} title="Notifications" href="/notifications" count={unreadNotes} />
        {notifications.length ? (
          <ul className="no-scrollbar min-h-0 flex-1 overflow-y-auto pb-2">
            {notifications.map((n) => {
              const Icon = NOTE_ICON[n.kind] ?? Bell;
              return (
                <li key={n.id}>
                  <a href={`/api/notifications/${n.id}`} className="flex gap-2.5 px-4 py-1.5 transition hover:bg-sand">
                    <span className={cx("mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full", n.read ? "bg-sand text-stone-400" : "bg-brand-50 text-brand-700")}>
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={cx("line-clamp-1 text-[12px]", n.read ? "text-stone-600" : "font-semibold")}>{n.title}</span>
                      <span className="block text-[10px] text-stone-400">{shortTime(n.at)}</span>
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="px-4 text-[13px] text-stone-500">You&apos;re all caught up.</p>
        )}
      </section>

      {open && (
        <QuickChat
          me={me}
          convo={open}
          onClose={() => {
            setOpen(null);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}

/** Pop-up to read the latest messages and reply without leaving the page. */
function QuickChat({ me, convo, onClose }: { me: string; convo: Convo; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [thread, setThread] = useState<QuickThread | null | undefined>(undefined);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, startSending] = useTransition();

  useEffect(() => {
    dialog.current?.showModal();
    let alive = true;
    openThread(convo.id).then((t) => alive && setThread(t));
    return () => {
      alive = false;
    };
  }, [convo.id]);

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [thread]);

  const send = () => {
    const body = text.trim();
    if (!body || sending) return;
    setError(null);
    startSending(async () => {
      const res = await sendMessage(convo.id, body);
      if (!res.ok) return setError(res.error);
      setText("");
      setThread((t) => (t ? { ...t, messages: [...t.messages, res.message] } : t));
    });
  };

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && dialog.current?.close()}
      aria-label={`Chat with ${convo.name}`}
      className="m-auto flex h-[min(36rem,85dvh)] w-[min(28rem,92vw)] flex-col overflow-hidden rounded-none border border-line bg-white p-0 shadow-2xl backdrop:bg-ink/40 [&:not([open])]:hidden"
    >
      <header className="flex items-center gap-2.5 border-b border-line px-4 py-3">
        <Avatar name={convo.name} src={convo.avatar} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{convo.name}</p>
          {thread?.other.profileHref && (
            <Link href={thread.other.profileHref} onClick={() => dialog.current?.close()} className="text-[12px] text-brand-700 hover:underline">View profile</Link>
          )}
        </div>
        <Link href={`/messages/${convo.id}`} onClick={() => dialog.current?.close()} aria-label="Open full conversation" className="flex h-8 w-8 items-center justify-center rounded-full text-stone-500 hover:bg-sand hover:text-ink">
          <ExternalLink className="h-4 w-4" />
        </Link>
        <button type="button" onClick={() => dialog.current?.close()} aria-label="Close" className="flex h-8 w-8 items-center justify-center rounded-full text-stone-500 hover:bg-sand hover:text-ink">
          <X className="h-4 w-4" />
        </button>
      </header>

      <div ref={list} className="min-h-0 flex-1 space-y-1.5 overflow-y-auto bg-sand/60 px-4 py-3">
        {thread === undefined && <p className="text-center text-[13px] text-stone-400">Loading…</p>}
        {thread === null && <p className="text-center text-[13px] text-stone-500">This conversation isn&apos;t available.</p>}
        {thread?.messages.map((m) => {
          const mine = m.senderId === me;
          if (m.kind !== "TEXT") {
            return <p key={m.id} className="py-1 text-center text-[11px] text-stone-500">{m.body}</p>;
          }
          return (
            <div key={m.id} className={cx("flex", mine ? "justify-end" : "justify-start")}>
              <p className={cx("max-w-[80%] px-3 py-1.5 text-[13px] whitespace-pre-line", mine ? "bg-ink text-white" : "border border-line bg-white")}>
                {m.body}
                <span className={cx("mt-0.5 block text-right text-[10px]", mine ? "text-stone-400" : "text-stone-400")}>{shortTime(m.createdAt)}</span>
              </p>
            </div>
          );
        })}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
        className="border-t border-line p-3"
      >
        {error && <p className="mb-2 text-[12px] text-red-700">{error}</p>}
        <div className="flex items-end gap-2">
          <label htmlFor="quick-reply" className="sr-only">Message {convo.name}</label>
          <textarea
            id="quick-reply"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            rows={2}
            maxLength={2000}
            placeholder="Write a message…"
            disabled={!thread}
            className="field min-h-0 flex-1 resize-none py-2 text-[13px]"
          />
          <button className="btn h-10 px-4" disabled={!thread || sending || !text.trim()} aria-label="Send">
            <Send className="h-4 w-4" />
          </button>
        </div>
      </form>
    </dialog>
  );
}

/* ── Signed out: featured pros for the page you're on ── */

export type Promo = {
  href: string; name: string; image: string | null; sub: string; area: string | null;
  verified: boolean; ratingAvg: number | null; ratingCount: number;
};

function pick(pathname: string): { key: "artisans" | "contractors" | "vendors"; title: string; more: string }[] {
  if (pathname.startsWith("/artisans")) return [{ key: "artisans", title: "Featured artisans", more: "/artisans" }];
  if (pathname.startsWith("/contractors")) return [{ key: "contractors", title: "Featured contractors", more: "/contractors" }];
  if (/^\/(search|products|vendors)/.test(pathname)) return [{ key: "vendors", title: "Featured vendors", more: "/search" }];
  return [
    { key: "artisans", title: "Featured artisans", more: "/artisans" },
    { key: "vendors", title: "Featured vendors", more: "/search" },
  ];
}

export function GuestRail({ promos }: { promos: Record<"artisans" | "contractors" | "vendors", Promo[]> }) {
  const pathname = usePathname() ?? "/";
  const groups = pick(pathname).filter((g) => promos[g.key].length);
  return (
    <div className="no-scrollbar h-full overflow-y-auto pb-6">
      {groups.map((g) => (
        <section key={g.key}>
          <div className="flex items-center justify-between px-4 pt-4 pb-2">
            <h2 className="text-[11px] font-bold tracking-wider text-stone-500 uppercase">{g.title}</h2>
            <Link href={g.more} className="text-[12px] font-semibold text-brand-700 hover:underline">See all</Link>
          </div>
          <ul>
            {promos[g.key].slice(0, groups.length > 1 ? 3 : 5).map((p) => (
              <li key={p.href}>
                <Link href={p.href} className="flex items-center gap-2.5 px-4 py-2 transition hover:bg-sand">
                  <Avatar name={p.name} src={p.image} size="md" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1 text-[13px] font-semibold">
                      <span className="truncate">{p.name}</span>
                      {p.verified && <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-label="Verified" />}
                    </span>
                    <span className="block truncate text-[12px] text-brand-700">{p.sub}</span>
                    <span className="flex items-center gap-1.5 text-[11px] text-stone-500">
                      {p.ratingCount > 0 && <span className="inline-flex items-center gap-0.5"><Star className="h-3 w-3 fill-amber-400 text-amber-400" />{p.ratingAvg?.toFixed(1)}</span>}
                      {p.area && <span className="truncate">{p.area}</span>}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <div className="mx-4 mt-4 border border-line bg-sand/60 p-4">
        <p className="text-[13px] font-semibold">Join Xera free</p>
        <p className="mt-1 text-[12px] text-stone-600">Message pros, book jobs, and get alerts when prices drop near you.</p>
        <Link href="/login" className="btn mt-3 h-9 w-full justify-center text-[13px]">Sign in or join</Link>
      </div>
    </div>
  );
}
