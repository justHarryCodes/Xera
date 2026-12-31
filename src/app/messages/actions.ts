"use server";

import { redirect } from "next/navigation";
import { messageSchema } from "@/lib/validation/engagement";
import { requireOnboardedUser } from "@/server/auth/dal";
import {
  MessageError, canReceiveMessages, conversationBetween, getConversation, markRead, sendText, threadMessages, type ThreadMessage,
} from "@/server/messages";

export type SendResult = { ok: true; message: ThreadMessage } | { ok: false; error: string };

export async function sendMessage(conversationId: string, body: string): Promise<SendResult> {
  const user = await requireOnboardedUser();
  const parsed = messageSchema.safeParse(body);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  try {
    return { ok: true, message: await sendText(user.id, conversationId, parsed.data) };
  } catch (e) {
    if (e instanceof MessageError) return { ok: false, error: e.message };
    throw e;
  }
}

/** "Message" button on a profile: open (or start) the conversation with that person. */
export async function startConversation(formData: FormData) {
  const user = await requireOnboardedUser();
  const recipientId = String(formData.get("recipientId") ?? "");
  if (!recipientId || recipientId === user.id || !(await canReceiveMessages(recipientId))) redirect("/messages");
  const conv = await conversationBetween(user.id, recipientId);
  redirect(`/messages/${conv.id}`);
}

export type QuickThread = {
  me: string;
  other: { name: string; avatarKey: string | null; profileHref: string | null };
  messages: ThreadMessage[];
};

/** Desktop reply pop-up: the latest messages of one of the user's conversations, marked read. */
export async function openThread(conversationId: string): Promise<QuickThread | null> {
  const user = await requireOnboardedUser();
  const convo = await getConversation(user.id, conversationId);
  if (!convo) return null;
  const messages = (await threadMessages(conversationId)).slice(-30);
  await markRead(user.id, conversationId);
  return { me: user.id, other: convo.other, messages };
}
