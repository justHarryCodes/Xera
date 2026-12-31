"use server";

import { revalidatePath } from "next/cache";
import { requireOnboardedUser } from "@/server/auth/dal";
import { markAllRead, saveSettings, type NotificationSettingsShape } from "@/server/notifications";

export async function markAllReadAction() {
  const user = await requireOnboardedUser();
  await markAllRead(user.id);
  revalidatePath("/notifications");
}

const KEYS: (keyof NotificationSettingsShape)[] = [
  "emailMessages", "emailBookings", "emailReviews", "emailOpportunities", "emailPrices", "opportunities", "priceAlerts",
];

export async function saveSettingsAction(_prev: { saved?: boolean } | undefined, formData: FormData) {
  const user = await requireOnboardedUser();
  const s = Object.fromEntries(KEYS.map((k) => [k, formData.get(k) === "on"])) as NotificationSettingsShape;
  await saveSettings(user.id, s);
  revalidatePath("/notifications/settings");
  return { saved: true };
}
