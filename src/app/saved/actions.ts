"use server";

import { revalidatePath } from "next/cache";
import { requireOnboardedUser } from "@/server/auth/dal";
import { unwatchProduct, watchProduct } from "@/server/price-alerts";

export async function toggleSaved(formData: FormData) {
  const user = await requireOnboardedUser();
  const productId = String(formData.get("productId") ?? "");
  if (!productId) return;
  if (formData.get("save") === "1") await watchProduct(user.id, productId, "SAVED");
  else await unwatchProduct(user.id, productId);
  revalidatePath(`/products/${productId}`);
  revalidatePath("/saved");
}
