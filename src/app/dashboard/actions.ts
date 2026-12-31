"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/server/auth/dal";
import { prisma } from "@/server/db/prisma";
import { bumpCacheGeneration } from "@/server/redis";

/** Artisans switch themselves in or out of search results. */
export async function setAvailability(available: boolean) {
  const user = await requireRole("ARTISAN");
  await prisma().artisanProfile.update({ where: { userId: user.id }, data: { isAvailable: available } });
  await bumpCacheGeneration("search:artisans"); // drop them from (or add them to) results right away
  revalidatePath("/dashboard");
}
