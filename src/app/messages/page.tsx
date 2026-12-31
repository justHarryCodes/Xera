import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { MessagesSquare } from "lucide-react";
import { Avatar, EmptyState } from "@/components/ui";
import { shortTime } from "@/lib/format";
import { requireOnboardedUser } from "@/server/auth/dal";
import { inbox } from "@/server/messages";
import { publicUrl } from "@/server/storage/r2";

export const metadata: Metadata = { title: "Messages" };

const ROLE = { ARTISAN: "Artisan", CONTRACTOR: "Contractor", VENDOR: "Vendor", CLIENT: "Client" } as Record<string, string>;

export default function MessagesPage() {
  return (
    <div className="container-page max-w-3xl py-6 sm:py-10">
      <h1 className="font-display text-xl font-bold sm:text-2xl">Messages</h1>
      <Suspense fallback={<InboxSkeleton />}>
        <Inbox />
      </Suspense>
    </div>
  );
}

async function Inbox() {
  const user = await requireOnboardedUser();
  const rows = await inbox(user.id);
  if (!rows.length) {
    return (
      <div className="mt-5">
        <EmptyState icon={<MessagesSquare className="h-6 w-6" />} title="No messages yet" action={<Link href="/artisans" className="btn">Find an artisan</Link>}>
          Tap Message on an artisan, contractor or vendor to start a conversation.
        </EmptyState>
      </div>
    );
  }
  return (
    <ul className="mt-5 divide-y divide-line border border-line bg-white">
      {rows.map((c) => {
        const mine = c.lastSenderId === user.id;
        return (
          <li key={c.id}>
            <Link href={`/messages/${c.id}`} className="flex items-center gap-3 px-4 py-3.5 transition hover:bg-sand/60">
              <Avatar name={c.otherName ?? "Member"} src={c.otherAvatar ? publicUrl(c.otherAvatar) : null} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className={c.unread ? "truncate text-sm font-bold" : "truncate text-sm font-semibold"}>
                    {c.otherName ?? "Member"}
                    {c.otherRole && ROLE[c.otherRole] && <span className="ml-1.5 text-[11px] font-medium text-stone-400">{ROLE[c.otherRole]}</span>}
                  </p>
                  <span className="shrink-0 text-[11px] text-stone-400">{shortTime(c.lastMessageAt)}</span>
                </div>
                <div className="mt-0.5 flex items-center justify-between gap-2">
                  <p className={c.unread ? "truncate text-[13px] font-medium text-ink" : "truncate text-[13px] text-stone-500"}>
                    {c.lastKind === "SYSTEM" ? c.lastBody : `${mine ? "You: " : ""}${c.lastBody}`}
                  </p>
                  {c.unread > 0 && (
                    <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-brand-600 px-1.5 text-[11px] font-bold text-white">
                      {c.unread}
                    </span>
                  )}
                </div>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function InboxSkeleton() {
  return (
    <div className="mt-5 divide-y divide-line border border-line bg-white">
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3.5">
          <div className="h-11 w-11 animate-pulse rounded-full bg-sand-deep" />
          <div className="flex-1 space-y-2">
            <div className="h-3.5 w-1/3 animate-pulse bg-sand-deep" />
            <div className="h-3 w-2/3 animate-pulse bg-sand-deep" />
          </div>
        </div>
      ))}
    </div>
  );
}
