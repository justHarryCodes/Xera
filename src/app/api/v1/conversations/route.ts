import type { Conversation, StartConversationBody, StartConversationData } from "@/lib/api/v1-types";
import { ApiError, handler, jsonBody, ok, preflight, requireMember, url } from "@/server/api/v1";
import { canReceiveMessages, conversationBetween, inbox } from "@/server/messages";

export const OPTIONS = preflight;

/** The signed-in member's conversations, newest first, with unread counts. */
export const GET = handler(async () => {
  const user = await requireMember();
  const rows = await inbox(user.id);
  return ok<Conversation[]>(rows.map((c) => ({
    id: c.id, otherId: c.otherId, otherName: c.otherName, otherAvatarUrl: url(c.otherAvatar), otherRole: c.otherRole,
    lastBody: c.lastBody, lastSenderId: c.lastSenderId, lastMessageAt: c.lastMessageAt.toISOString(), unread: c.unread,
  })));
});

/** Open (or start) a conversation with another member. Body: { userId }. */
export const POST = handler(async (req) => {
  const user = await requireMember();
  const { userId } = (await jsonBody(req)) as Partial<StartConversationBody>;
  if (typeof userId !== "string" || !userId) throw new ApiError(400, "INVALID", "Say who to message.");
  if (userId === user.id) throw new ApiError(400, "INVALID", "You can't message yourself.");
  if (!(await canReceiveMessages(userId))) throw new ApiError(404, "NOT_FOUND", "This person can't receive messages.");
  const conv = await conversationBetween(user.id, userId);
  return ok<StartConversationData>({ id: conv.id });
});
