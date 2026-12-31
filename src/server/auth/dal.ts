import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import type { Role } from "@/generated/prisma/enums";
import { prisma } from "../db/prisma";
import { getSession } from "./session";

/**
 * Data Access Layer: the one place that turns a session into a user.
 * Every page, Route Handler and Server Action checks auth through these helpers.
 * Pages that call them must render them inside <Suspense> (Cache Components).
 */

export type CurrentUser = {
  id: string;
  email: string;
  fullName: string | null;
  role: Role | null;
};

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await getSession();
  if (!session) return null;

  const user = await prisma().user.findUnique({
    where: { id: session.userId },
    select: { id: true, email: true, fullName: true, role: true, status: true },
  });
  if (!user || user.status !== "ACTIVE") return null;

  return { id: user.id, email: user.email, fullName: user.fullName, role: user.role };
});

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** Signed in and has finished onboarding (role chosen). */
export async function requireOnboardedUser(): Promise<CurrentUser & { role: Role }> {
  const user = await requireUser();
  if (!user.role) redirect("/onboarding");
  return user as CurrentUser & { role: Role };
}

export async function requireRole(...roles: Role[]) {
  const user = await requireOnboardedUser();
  if (!roles.includes(user.role)) redirect("/dashboard");
  return user;
}
