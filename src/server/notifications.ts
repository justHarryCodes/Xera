import "server-only";
import type { NotificationKind } from "@/generated/prisma/enums";
import { prisma } from "./db/prisma";
import { notify } from "./email/notify";
import { allow } from "./redis";

export type NotificationSettingsShape = {
  emailMessages: boolean;
  emailBookings: boolean;
  emailReviews: boolean;
  emailOpportunities: boolean;
  emailPrices: boolean;
  opportunities: boolean;
  priceAlerts: boolean;
};

export const DEFAULT_SETTINGS: NotificationSettingsShape = {
  emailMessages: true,
  emailBookings: true,
  emailReviews: true,
  emailOpportunities: true,
  emailPrices: false,
  opportunities: true,
  priceAlerts: true,
};

const EMAIL_SETTING: Record<NotificationKind, keyof NotificationSettingsShape> = {
  MESSAGE: "emailMessages",
  BOOKING: "emailBookings",
  REVIEW: "emailReviews",
  OPPORTUNITY: "emailOpportunities",
  QUOTE: "emailBookings", // quotes and job-post activity are as important as bookings
  PRICE_DROP: "emailPrices",
  CHEAPER_NEARBY: "emailPrices",
};

/** In-app kinds a user can mute entirely. */
const MUTE_SETTING: Partial<Record<NotificationKind, keyof NotificationSettingsShape>> = {
  OPPORTUNITY: "opportunities",
  PRICE_DROP: "priceAlerts",
  CHEAPER_NEARBY: "priceAlerts",
};

export async function getSettings(userId: string): Promise<NotificationSettingsShape> {
  const row = await prisma().notificationSettings.findUnique({ where: { userId } });
  if (!row) return DEFAULT_SETTINGS;
  const { userId: _ignored, ...rest } = row;
  void _ignored;
  return rest;
}

export type NotifyInput = {
  userId: string;
  kind: NotificationKind;
  title: string;
  body?: string | null;
  href: string;
  /** Same key → the existing row is refreshed and marked unread again. */
  dedupeKey?: string;
  /** Email copy; omit for in-app only. */
  email?: { subject: string; lines: string[]; label: string };
  /** Seconds between emails for the same key (stops a busy chat sending dozens). */
  emailEvery?: number;
};

/**
 * Create (or refresh) one in-app notification and, if the user's settings
 * allow, email it. Never throws: a notification must not undo the action
 * that caused it.
 */
export async function notifyUser(n: NotifyInput): Promise<void> {
  try {
    const user = await prisma().user.findUnique({
      where: { id: n.userId },
      select: { email: true, status: true, notificationSettings: true },
    });
    if (!user || user.status !== "ACTIVE") return;
    const settings = user.notificationSettings ?? DEFAULT_SETTINGS;
    const mute = MUTE_SETTING[n.kind];
    if (mute && !settings[mute]) return;

    const data = { kind: n.kind, title: n.title, body: n.body ?? null, href: n.href };
    if (n.dedupeKey) {
      await prisma().notification.upsert({
        where: { userId_dedupeKey: { userId: n.userId, dedupeKey: n.dedupeKey } },
        create: { ...data, userId: n.userId, dedupeKey: n.dedupeKey },
        update: { ...data, readAt: null, createdAt: new Date() },
      });
    } else {
      await prisma().notification.create({ data: { ...data, userId: n.userId } });
    }

    if (!n.email || !settings[EMAIL_SETTING[n.kind]]) return;
    if (n.emailEvery && !(await allow(`mail:${n.userId}:${n.dedupeKey ?? n.kind}`, 1, n.emailEvery))) return;
    await notify(user.email, n.email.subject, n.email.lines, { label: n.email.label, path: n.href });
  } catch (err) {
    console.error("[notify] failed", n.kind, n.userId, err);
  }
}

/** Fan out to many users (job alerts, price alerts) without blocking on each. */
export async function notifyMany(list: NotifyInput[]): Promise<void> {
  for (let i = 0; i < list.length; i += 20) {
    await Promise.all(list.slice(i, i + 20).map(notifyUser));
  }
}

export async function unreadNotificationCount(userId: string) {
  // Messages have their own badge on the inbox icon, so the bell leaves them out.
  return prisma().notification.count({ where: { userId, readAt: null, kind: { not: "MESSAGE" } } });
}

export async function listNotifications(userId: string, take = 60) {
  return prisma().notification.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take,
    select: { id: true, kind: true, title: true, body: true, href: true, readAt: true, createdAt: true },
  });
}

export async function markNotificationRead(userId: string, id: string) {
  const n = await prisma().notification.findFirst({ where: { id, userId }, select: { href: true, readAt: true } });
  if (n && !n.readAt) await prisma().notification.update({ where: { id }, data: { readAt: new Date() } });
  return n?.href ?? null;
}

export async function markAllRead(userId: string) {
  await prisma().notification.updateMany({ where: { userId, readAt: null }, data: { readAt: new Date() } });
}

/** Opening a conversation clears its "new messages" notification. */
export async function markKeyRead(userId: string, dedupeKey: string) {
  await prisma().notification.updateMany({ where: { userId, dedupeKey, readAt: null }, data: { readAt: new Date() } });
}

export async function saveSettings(userId: string, s: NotificationSettingsShape) {
  await prisma().notificationSettings.upsert({ where: { userId }, create: { userId, ...s }, update: s });
}
