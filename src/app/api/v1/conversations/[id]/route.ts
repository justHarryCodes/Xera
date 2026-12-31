import type { Message, Thread } from "@/lib/api/v1-types";
import { messageSchema } from "@/lib/validation/engagement";
import { ApiError, handler, jsonBody, ok, preflight, requireMember, url } from "@/server/api/v1";
import { MessageError, getConversation, markRead, sendText, threadMessages, type ThreadMessage } from "@/server/messages";

export const OPTIONS = preflight;

const dto = (m: ThreadMessage): Message => ({ ...m, kind: m.kind, createdAt: m.createdAt.toISOString() });

async function mine(userId: string, id: string) {
  const convo = await getConversation(userId, id);
  if (!convo) throw new ApiError(404, "NOT_FOUND", "Conversation not found.");
  return convo;
}

/** Messages in one conversation (marks it read). `?after=<ISO date>` returns only newer messages, for polling. */
export const GET = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireMember();
  const { id } = await params;
  const convo = await mine(user.id, id);
  const afterRaw = req.nextUrl.searchParams.get("after");
  const after = afterRaw && !Number.isNaN(Date.parse(afterRaw)) ? new Date(afterRaw) : undefined;
  const messages = await threadMessages(id, after);
  await markRead(user.id, id);
  return ok<Thread>({ id, other: { ...convo.other, avatarUrl: url(convo.other.avatarKey) }, messages: messages.map(dto) });
});

/** Send a text message. Body: { body }. */
export const POST = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireMember();
  const { id } = await params;
  await mine(user.id, id);
  const raw = (await jsonBody(req)) as { body?: unknown };
  const parsed = messageSchema.safeParse(raw?.body);
  if (!parsed.success) throw new ApiError(400, "INVALID", parsed.error.issues[0]?.message ?? "Write a message.");
  try {
    return ok<Message>(dto(await sendText(user.id, id, parsed.data)), { status: 201 });
  } catch (e) {
    if (e instanceof MessageError) throw new ApiError(400, "CANNOT_SEND", e.message);
    throw e;
  }
});
