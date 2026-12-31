import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { MessageKind } from "@/generated/prisma/enums";
import { prisma } from "./db/prisma";
import { markKeyRead, notifyUser } from "./notifications";
import { allow } from "./redis";

/**
 * In-app messages. One conversation per pair of users, stored with the two ids
 * sorted (userAId < userBId). Unread = messages from the other person newer
 * than my last-read time. Clients poll for new messages (see /api/messages).
 */

type Tx = Prisma.TransactionClient;
const db = (tx?: Tx) => tx ?? prisma();

export const pair = (a: string, b: string) => (a < b ? { userAId: a, userBId: b } : { userAId: b, userBId: a });

export class MessageError extends Error {}

/** Get or create the conversation between two users. */
export async function conversationBetween(a: string, b: string, tx?: Tx) {
  if (a === b) throw new MessageError("You can't message yourself.");
  const key = pair(a, b);
  return db(tx).conversation.upsert({
    where: { userAId_userBId: key },
    update: {},
    create: key,
    select: { id: true },
  });
}

/** Someone people can message: active and finished signing up. */
export async function canReceiveMessages(userId: string) {
  const u = await prisma().user.findUnique({ where: { id: userId }, select: { status: true, role: true } });
  return !!u && u.status === "ACTIVE" && !!u.role && u.role !== "ADMIN";
}

/** Append a message and bump the conversation. The sender has, by definition, read it. */
export async function postMessage(
  conversationId: string,
  senderId: string,
  body: string,
  opts: { kind?: MessageKind; bookingId?: string } = {},
  tx?: Tx,
) {
  const conv = await db(tx).conversation.findUniqueOrThrow({ where: { id: conversationId }, select: { userAId: true } });
  const now = new Date();
  const [message] = await Promise.all([
    db(tx).message.create({
      data: { conversationId, senderId, body, kind: opts.kind ?? "TEXT", bookingId: opts.bookingId, createdAt: now },
      select: { id: true, senderId: true, body: true, kind: true, bookingId: true, createdAt: true },
    }),
    db(tx).conversation.update({
      where: { id: conversationId },
      data: { lastMessageAt: now, ...(conv.userAId === senderId ? { aLastReadAt: now } : { bLastReadAt: now }) },
    }),
  ]);
  return message;
}

/** A member sends a text message. Checks membership and a per-user rate limit. */
export async function sendText(senderId: string, conversationId: string, body: string) {
  const conv = await prisma().conversation.findUnique({ where: { id: conversationId }, select: { userAId: true, userBId: true } });
  if (!conv || (conv.userAId !== senderId && conv.userBId !== senderId)) throw new MessageError("Conversation not found.");
  if (!(await allow(`msg:${senderId}`, 30, 60))) throw new MessageError("You're sending messages too fast. Wait a moment.");
  const msg = await postMessage(conversationId, senderId, body);
  const recipientId = conv.userAId === senderId ? conv.userBId : conv.userAId;
  const from = await displayName(senderId);
  const snippet = body.length > 90 ? `${body.slice(0, 90)}…` : body;
  // One row per conversation, refreshed by each new message; at most one email per 15 minutes.
  await notifyUser({
    userId: recipientId,
    kind: "MESSAGE",
    title: `New message from ${from}`,
    body: snippet,
    href: `/messages/${conversationId}`,
    dedupeKey: `msg:${conversationId}`,
    email: { subject: `New message from ${from}`, lines: [`${from} wrote:`, snippet], label: "Reply" },
    emailEvery: 15 * 60,
  });
  return msg;
}

/** Business name for vendors and contractors, otherwise the person's name. */
export async function displayName(userId: string) {
  const u = await prisma().user.findUnique({
    where: { id: userId },
    select: { fullName: true, vendorProfile: { select: { businessName: true } }, contractorProfile: { select: { companyName: true } } },
  });
  return u?.vendorProfile?.businessName ?? u?.contractorProfile?.companyName ?? u?.fullName ?? "A Xera member";
}

/** Inbox: newest conversation first, with the other person, last message and unread count. */
export async function inbox(userId: string) {
  const rows = await prisma().$queryRaw<
    {
      id: string; otherId: string; otherName: string | null; otherAvatar: string | null; otherRole: string | null;
      lastBody: string | null; lastKind: string | null; lastSenderId: string | null; lastMessageAt: Date; unread: number;
    }[]
  >`
    SELECT c.id, o.id AS "otherId", COALESCE(vp."businessName", cp."companyName", o."fullName") AS "otherName",
      COALESCE(vp."logoKey", cp."logoKey", o."avatarKey") AS "otherAvatar", o.role::text AS "otherRole",
      m.body AS "lastBody", m.kind::text AS "lastKind", m."senderId" AS "lastSenderId", c."lastMessageAt",
      (SELECT count(*) FROM messages x WHERE x."conversationId" = c.id AND x."senderId" <> ${userId}
         AND x."createdAt" > COALESCE(CASE WHEN c."userAId" = ${userId} THEN c."aLastReadAt" ELSE c."bLastReadAt" END, 'epoch'))::int AS unread
    FROM conversations c
    JOIN users o ON o.id = CASE WHEN c."userAId" = ${userId} THEN c."userBId" ELSE c."userAId" END
    LEFT JOIN vendor_profiles vp ON vp."userId" = o.id
    LEFT JOIN contractor_profiles cp ON cp."userId" = o.id
    LEFT JOIN LATERAL (SELECT body, kind, "senderId" FROM messages WHERE "conversationId" = c.id ORDER BY "createdAt" DESC LIMIT 1) m ON true
    WHERE (c."userAId" = ${userId} OR c."userBId" = ${userId}) AND m.body IS NOT NULL
    ORDER BY c."lastMessageAt" DESC
    LIMIT 100`;
  return rows;
}

/** Total unread messages, for the header badge. */
export async function unreadCount(userId: string): Promise<number> {
  const [{ n }] = await prisma().$queryRaw<{ n: number }[]>`
    SELECT count(*)::int AS n
    FROM messages x JOIN conversations c ON c.id = x."conversationId"
    WHERE (c."userAId" = ${userId} OR c."userBId" = ${userId}) AND x."senderId" <> ${userId}
      AND x."createdAt" > COALESCE(CASE WHEN c."userAId" = ${userId} THEN c."aLastReadAt" ELSE c."bLastReadAt" END, 'epoch')`;
  return n;
}

export type ThreadMessage = { id: string; senderId: string; body: string; kind: MessageKind; bookingId: string | null; createdAt: Date };

/** A conversation the user belongs to, with the other person. Null if not theirs. */
export async function getConversation(userId: string, conversationId: string) {
  const c = await prisma().conversation.findUnique({
    where: { id: conversationId },
    select: { id: true, userAId: true, userBId: true },
  });
  if (!c || (c.userAId !== userId && c.userBId !== userId)) return null;
  const otherId = c.userAId === userId ? c.userBId : c.userAId;
  const other = await prisma().user.findUniqueOrThrow({
    where: { id: otherId },
    select: {
      id: true, fullName: true, avatarKey: true, role: true,
      artisanProfile: { select: { id: true } },
      contractorProfile: { select: { id: true, companyName: true, logoKey: true } },
      vendorProfile: { select: { id: true, businessName: true, logoKey: true } },
    },
  });
  const profileHref = other.artisanProfile ? `/artisans/${other.artisanProfile.id}`
    : other.contractorProfile ? `/contractors/${other.contractorProfile.id}`
    : other.vendorProfile ? `/vendors/${other.vendorProfile.id}` : null;
  return {
    id: c.id,
    other: {
      id: other.id,
      name: other.vendorProfile?.businessName ?? other.contractorProfile?.companyName ?? other.fullName ?? "Member",
      avatarKey: other.vendorProfile?.logoKey ?? other.contractorProfile?.logoKey ?? other.avatarKey,
      role: other.role,
      profileHref,
    },
  };
}

/** Messages in a conversation: the latest page, or only those after `after` (polling). */
export async function threadMessages(conversationId: string, after?: Date): Promise<ThreadMessage[]> {
  if (after) {
    return prisma().message.findMany({
      where: { conversationId, createdAt: { gt: after } },
      orderBy: { createdAt: "asc" },
      take: 200,
      select: { id: true, senderId: true, body: true, kind: true, bookingId: true, createdAt: true },
    });
  }
  const latest = await prisma().message.findMany({
    where: { conversationId },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: { id: true, senderId: true, body: true, kind: true, bookingId: true, createdAt: true },
  });
  return latest.reverse();
}

export async function markRead(userId: string, conversationId: string) {
  const c = await prisma().conversation.findUnique({ where: { id: conversationId }, select: { userAId: true, userBId: true } });
  if (!c) return;
  const now = new Date();
  if (c.userAId === userId) await prisma().conversation.update({ where: { id: conversationId }, data: { aLastReadAt: now } });
  else if (c.userBId === userId) await prisma().conversation.update({ where: { id: conversationId }, data: { bLastReadAt: now } });
  else return;
  await markKeyRead(userId, `msg:${conversationId}`);
}
