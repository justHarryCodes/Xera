import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireOnboardedUser } from "@/server/auth/dal";
import { getConversation, markRead, threadMessages } from "@/server/messages";
import { publicUrl } from "@/server/storage/r2";
import { Thread } from "./thread";

export const metadata: Metadata = { title: "Messages" };

export default function ConversationPage(props: PageProps<"/messages/[id]">) {
  return (
    <Suspense fallback={<div className="container-page max-w-3xl py-6"><div className="h-[60vh] animate-pulse border border-line bg-white" /></div>}>
      <Conversation {...props} />
    </Suspense>
  );
}

async function Conversation({ params }: PageProps<"/messages/[id]">) {
  const [{ id }, user] = await Promise.all([params, requireOnboardedUser()]);
  const conv = await getConversation(user.id, id);
  if (!conv) notFound();
  const [messages] = await Promise.all([threadMessages(id), markRead(user.id, id)]);
  return (
    <Thread
      conversationId={id}
      meId={user.id}
      other={{ ...conv.other, avatarUrl: conv.other.avatarKey ? publicUrl(conv.other.avatarKey) : null }}
      initial={messages.map((m) => ({ ...m, createdAt: m.createdAt.toISOString() }))}
    />
  );
}
